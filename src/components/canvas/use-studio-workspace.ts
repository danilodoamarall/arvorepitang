"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { normalizeEffectProps } from "@/canvas-screens/effect-schemas";
import { CANVAS_ARTBOARDS, CANVAS_FLOWS } from "@/canvas-screens/manifest";

import {
  hydrateImageAsset,
  openAssetSession,
  releaseRuntimeUrls,
} from "./studio-assets";
import {
  collectHistoryIds,
  collectReferencedAssets,
  commitHistory,
  createEmptyDocument,
  createStudioHistory,
  deserializeDocumentWithStatus,
  findOrphanedAssets,
  hydrateHistoryAssets,
  serializeDocument,
  type StudioDocument,
  type StudioHistory,
} from "./studio-document";

const STORAGE_KEY = "canvasui.studio.v1";
export const defaultWorkspace = {
  key: STORAGE_KEY,
  manifest: CANVAS_ARTBOARDS,
  flows: CANVAS_FLOWS,
};
export type Workspace = typeof defaultWorkspace;
const read = (raw: string | null, workspace: Workspace) =>
  deserializeDocumentWithStatus(
    raw,
    workspace.flows,
    normalizeEffectProps,
    workspace.manifest,
  );

// Store both documents in one localStorage entry. A quota failure cannot
// publish the imported document without its recovery copy or vice versa.
function previousDocument(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const previous = JSON.parse(raw)?.previousWorkspace;
    return previous == null ? null : JSON.stringify(previous);
  } catch {
    return null;
  }
}

function encodeWorkspace(doc: StudioDocument, previous: string | null) {
  const serialized = serializeDocument(doc);
  if (!previous) return serialized;
  return JSON.stringify({
    ...JSON.parse(serialized),
    previousWorkspace: JSON.parse(previous),
  });
}

export function readInitialDocument(workspace: Workspace) {
  try {
    return read(window.localStorage.getItem(workspace.key), workspace).doc;
  } catch {
    return createEmptyDocument(workspace.flows);
  }
}

type Transform = (history: StudioHistory) => StudioHistory;

/** Commands run synchronously against the latest accepted state, including
 * commands in the same React batch. React only receives immutable snapshots.
 * Persistence and URL disposal happen after the snapshot has been committed. */
export function useStudioWorkspace(workspace: Workspace) {
  const [history, setHistory] = useState(() =>
    createStudioHistory(createEmptyDocument(workspace.flows)),
  );
  const [storageNotice, setStorageNotice] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const current = useRef(history);
  const committed = useRef(history);
  const generation = useRef(0);
  const assetSession = useRef<Promise<void> | null>(null);
  const initialized = useRef(false);
  const dirty = useRef(false);
  const lastSaved = useRef<string | null>(null);
  const previous = useRef<string | null>(null);
  const [canRestore, setCanRestore] = useState(false);
  const writable = useRef(false);
  const [tuningPreview, setTuningPreview] = useState<StudioDocument | null>(
    null,
  );
  const scrub = useRef<{ base: StudioHistory; doc: StudioDocument } | null>(
    null,
  );
  const cancelScrub = useCallback(() => {
    if (!scrub.current) return;
    scrub.current = null;
    setTuningPreview(null);
  }, []);
  const disposeSession = useCallback(() => {
    // StrictMode and Fast Refresh restart effects in the same turn.
    // Keep URLs owned by a resumed workspace until an actual unmount.
    const disposed = ++generation.current;
    const owned = collectReferencedAssets(current.current);
    queueMicrotask(() => {
      if (generation.current !== disposed) return;
      releaseRuntimeUrls([...owned.assetIds], [...owned.blobUrls]);
    });
  }, []);

  const publish = useCallback((next: StudioHistory) => {
    current.current = next;
    setHistory(next);
    return next;
  }, []);

  const transitionHistory = useCallback(
    (transform: Transform) => {
      cancelScrub();
      const prev = current.current;
      const next = transform(prev);
      if (prev === next) return prev;
      dirty.current = true;
      return publish(next);
    },
    [cancelScrub, publish],
  );

  const commitDoc = useCallback(
    (
      update: (doc: StudioDocument, ids: ReadonlySet<string>) => StudioDocument,
    ) =>
      transitionHistory((prev) =>
        commitHistory(
          prev,
          update(prev.present, collectHistoryIds(prev, workspace.manifest)),
        ),
      ),
    [transitionHistory, workspace],
  );

  // Previews share the same base. End/cancel consumes it once, so dragging
  // never evicts an earlier undo step or turns pointer samples into edits.
  const beginScrub = useCallback(() => {
    const base = current.current;
    scrub.current = { base, doc: base.present };
  }, []);
  const endScrub = useCallback(() => {
    const pending = scrub.current;
    if (!pending) return;
    cancelScrub();
    if (current.current === pending.base) {
      transitionHistory((prev) => commitHistory(prev, pending.doc));
    }
  }, [cancelScrub, transitionHistory]);
  const editProperty = useCallback(
    (update: (doc: StudioDocument) => StudioDocument) => {
      const pending = scrub.current;
      if (!pending) return commitDoc(update);
      pending.doc = update(pending.base.present);
      setTuningPreview(pending.doc);
    },
    [commitDoc],
  );

  useEffect(() => {
    window.addEventListener("blur", cancelScrub);
    return () => window.removeEventListener("blur", cancelScrub);
  }, [cancelScrub]);

  useEffect(() => {
    const epoch = ++generation.current;
    const session = openAssetSession(() => {
      // A Fast Refresh can remount effects while Undo still owns blobs.
      if (initialized.current) return null;
      // Documents share IndexedDB. Never prune images reachable by another collection.
      const live = new Set<string>();
      for (const key of [STORAGE_KEY, "canvasui.studio.devl.v1"]) {
        const raw = window.localStorage.getItem(key);
        if (!raw) continue;
        for (const snapshot of [raw, previousDocument(raw)]) {
          if (!snapshot) continue;
          const saved = read(snapshot, workspace);
          if (saved.status !== "ok") return null;
          for (const id of collectReferencedAssets(
            createStudioHistory(saved.doc),
          ).assetIds)
            live.add(id);
        }
      }
      return live;
    });

    assetSession.current = session.ready;
    const frame = requestAnimationFrame(() => {
      if (generation.current !== epoch) return;
      if (!initialized.current) {
        initialized.current = true;
        let raw: string | null;
        try {
          raw = window.localStorage.getItem(workspace.key);
        } catch {
          writable.current = false;
          setStorageNotice(
            "Browser storage is unavailable. Changes are session only.",
          );
          setReady(true);
          return;
        }
        lastSaved.current = raw;
        previous.current = previousDocument(raw);
        setCanRestore(previous.current !== null);
        const loaded = read(raw, workspace);
        writable.current =
          loaded.status === "ok" ||
          loaded.status === "empty" ||
          loaded.status === "recovered";
        if (!writable.current) {
          setStorageNotice(
            loaded.status === "incompatible"
              ? "This workspace uses an unsupported version. Saved data is protected. Changes are session only."
              : "Saved workspace data is unreadable. The original is protected. Changes are session only.",
          );
        } else if (loaded.status === "recovered") {
          setStorageNotice(
            `Recovered workspace. Skipped ${loaded.recoveredIssues.length} invalid entries.`,
          );
        }
        const initial = createStudioHistory(loaded.doc);
        dirty.current = false;
        publish(initial);
        setReady(true);
      }
      const ids = Array.from(collectReferencedAssets(current.current).assetIds);
      if (!ids.length) return;
      void Promise.all(
        ids.map(
          async (id) =>
            [
              id,
              await hydrateImageAsset(id, () => generation.current === epoch),
            ] as const,
        ),
      ).then((entries) => {
        if (generation.current !== epoch) return;
        const urls = new Map<string, string>();
        for (const [id, url] of entries) if (url) urls.set(id, url);
        if (urls.size) {
          const hydrated = hydrateHistoryAssets(current.current, urls);
          if (scrub.current) {
            scrub.current.base = hydrated;
            scrub.current.doc = hydrateHistoryAssets(
              createStudioHistory(scrub.current.doc),
              urls,
            ).present;
            setTuningPreview(scrub.current.doc);
          }
          publish(hydrated);
        }
        const missing = ids.length - urls.size;
        if (missing)
          setStorageNotice(
            `${missing} saved image asset${missing === 1 ? "" : "s"} could not be loaded from browser storage.`,
          );
      });
    });
    return () => {
      disposeSession();
      cancelAnimationFrame(frame);
      session.close();
    };
  }, [publish, disposeSession, workspace]);

  useEffect(() => {
    if (!ready) return;
    const orphaned = findOrphanedAssets(committed.current, history);
    committed.current = history;
    releaseRuntimeUrls(orphaned.assetIds, orphaned.blobUrls);
    if (!dirty.current || !writable.current || current.current !== history)
      return;
    const reportFailure = (message: string) => {
      // Keep rendering the in-memory document even if the adapter fails.
      queueMicrotask(() => setStorageNotice(message));
    };
    try {
      const saved = window.localStorage.getItem(workspace.key);
      const next = encodeWorkspace(history.present, previous.current);
      if (saved !== lastSaved.current && saved !== next) {
        writable.current = false;
        reportFailure(
          "This workspace changed in another tab. Saving paused to protect that version. Reload to use it.",
        );
        return;
      }
      if (saved !== next) window.localStorage.setItem(workspace.key, next);
      lastSaved.current = next;
      dirty.current = false;
    } catch {
      reportFailure(
        "Unable to save workspace. Changes are session only. Check storage quota or private mode.",
      );
    }
  }, [history, ready, workspace]);

  const replaceWorkspace = useCallback(
    (expected: StudioDocument, doc: StudioDocument) => {
      if (current.current.present !== expected)
        throw new Error("Workspace changed while opening. Try again.");
      if (!writable.current)
        throw new Error(
          "Saving is paused. Save a copy and reload before opening another canvas.",
        );
      if (
        expected.shapes.some(
          (shape) => shape.type === "image" && !shape.assetId,
        )
      )
        throw new Error(
          "Save a copy first. Session-only images cannot be backed up.",
        );
      const recovery = serializeDocument(expected);
      const next = encodeWorkspace(doc, recovery);
      try {
        if (window.localStorage.getItem(workspace.key) !== lastSaved.current) {
          writable.current = false;
          throw new Error(
            "This workspace changed in another tab. Saving paused. Reload to use it.",
          );
        }
        window.localStorage.setItem(workspace.key, next);
      } catch (error) {
        if (!writable.current) throw error;
        throw new Error(
          "Unable to save the recovery copy. Check storage quota. Workspace unchanged.",
        );
      }
      lastSaved.current = next;
      previous.current = recovery;
      setCanRestore(true);
      dirty.current = false;
      generation.current++;
      cancelScrub();
      publish(commitHistory(current.current, doc));
    },
    [cancelScrub, publish, workspace],
  );

  const restorePrevious = useCallback(
    async (expected: StudioDocument) => {
      const epoch = generation.current;
      const restored = read(previous.current, workspace);
      if (restored.status !== "ok")
        throw new Error("Recovery copy unavailable. Workspace unchanged.");
      await assetSession.current;
      const snapshot = createStudioHistory(restored.doc);
      const urls = new Map<string, string>();
      const isCurrent = () =>
        generation.current === epoch && current.current.present === expected;
      for (const id of collectReferencedAssets(snapshot).assetIds) {
        const url = await hydrateImageAsset(id, isCurrent);
        if (!url)
          throw new Error("Could not restore all images. Workspace unchanged.");
        urls.set(id, url);
      }
      if (!isCurrent())
        throw new Error("Workspace changed while restoring. Try again.");
      const doc = hydrateHistoryAssets(snapshot, urls).present;
      replaceWorkspace(expected, doc);
      return doc;
    },
    [replaceWorkspace, workspace],
  );

  const resetWorkspace = useCallback(() => {
    previous.current = null;
    setCanRestore(false);
    generation.current++;
    return transitionHistory(() =>
      createStudioHistory(createEmptyDocument(workspace.flows)),
    ).present;
  }, [transitionHistory, workspace]);

  return {
    history,
    tuningPreview,
    generation,
    assetSession,
    ready,
    storageNotice,
    setStorageNotice,
    transitionHistory,
    commitDoc,
    editProperty,
    beginScrub,
    endScrub,
    cancelScrub,
    resetWorkspace,
    replaceWorkspace,
    canRestore,
    restorePrevious,
  };
}

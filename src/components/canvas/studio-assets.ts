"use client";

/**
 * Browser adapter for durable Studio image assets (ADR-0001).
 * Persists uploaded image Blobs in IndexedDB so Shapes survive reload.
 * Releases local URLs after the last history reference. Durable collection
 * requires an exclusive Web Lock, never a single tab's view of history.
 */

const DB_NAME = "canvas-studio-assets-v1";
const STORE_NAME = "blobs";

export type AssetSaveResult =
  | { ok: true; objectUrl: string }
  | { ok: false; objectUrl: string; error: string };

let dbPromise: Promise<IDBDatabase> | null = null;
const runtimeUrls = new Map<string, string>();

function openAssetDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(
      new Error("IndexedDB is unavailable in this browser."),
    );
  }
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error("Failed to open Studio asset database."));
    };
  });
  return dbPromise;
}

export async function saveImageAsset(
  assetId: string,
  blob: Blob,
): Promise<AssetSaveResult> {
  const objectUrl = URL.createObjectURL(blob);

  try {
    const db = await openAssetDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).add(blob, assetId);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error("Failed to persist image asset."));
      tx.onabort = () =>
        reject(tx.error ?? new Error("Image asset storage quota exceeded."));
    });
    runtimeUrls.set(assetId, objectUrl);
    return { ok: true, objectUrl };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Unable to persist image to browser storage.";
    return { ok: false, objectUrl, error: message };
  }
}

export async function hydrateImageAsset(
  assetId: string,
  isCurrent: () => boolean,
): Promise<string | null> {
  const cached = runtimeUrls.get(assetId);
  if (cached) return cached;

  try {
    const db = await openAssetDb();
    const blob = await new Promise<Blob | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(assetId);
      req.onsuccess = () => resolve(req.result as Blob | undefined);
      req.onerror = () => reject(req.error);
    });
    if (!(blob instanceof Blob) || !isCurrent()) return null;
    const url = URL.createObjectURL(blob);
    runtimeUrls.set(assetId, url);
    return url;
  } catch {
    return null;
  }
}

export function releaseRuntimeUrls(
  assetIds: readonly string[],
  blobUrls: readonly string[] = [],
): void {
  const revoked = new Set<string>();

  for (const assetId of assetIds) {
    const cached = runtimeUrls.get(assetId);
    if (cached) {
      URL.revokeObjectURL(cached);
      revoked.add(cached);
      runtimeUrls.delete(assetId);
    }
  }

  for (const url of blobUrls) {
    if (url.startsWith("blob:") && !revoked.has(url)) {
      URL.revokeObjectURL(url);
      revoked.add(url);
    }
  }
}

async function deleteBlobs(assetIds: readonly string[]) {
  if (assetIds.length === 0) return;

  try {
    const db = await openAssetDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      for (const id of assetIds) {
        store.delete(id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Best-effort IndexedDB cleanup when storage is unavailable
  }
}

// A newly decoded file can be abandoned before being published to any document.
export function discardUpload(id: string, saved: AssetSaveResult) {
  releaseRuntimeUrls(saved.ok ? [id] : [], [saved.objectUrl]);
  if (saved.ok) void deleteBlobs([id]);
}

async function pruneStaleStoredAssets(
  referencedAssetIds: ReadonlySet<string>,
): Promise<void> {
  try {
    const db = await openAssetDb();
    const allKeys = await new Promise<string[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAllKeys();
      req.onsuccess = () =>
        resolve(
          (req.result ?? []).filter((k): k is string => typeof k === "string"),
        );
      req.onerror = () => reject(req.error);
    });
    const stale = allKeys.filter((id) => !referencedAssetIds.has(id));
    if (stale.length > 0) {
      await deleteBlobs(stale);
    }
  } catch {
    // Storage unavailable
  }
}

/**
 * Enqueue exclusive maintenance and a shared session in that order. Other
 * tabs' shared locks protect even the blobs reachable only through Undo.
 * Without Web Locks we retain bytes rather than guess which tabs are alive.
 */
export function openAssetSession(
  readSavedIds: () => ReadonlySet<string> | null,
) {
  const unlocked = { ready: Promise.resolve(), close: () => {} };
  let locks: LockManager;
  try {
    locks = navigator.locks;
    if (!locks) return unlocked;
  } catch {
    return unlocked;
  }
  const name = DB_NAME + ":session";
  let close!: () => void;
  const lifetime = new Promise<void>((resolve) => {
    close = resolve;
  });
  let active = true;
  void locks
    .request(name, { mode: "exclusive", ifAvailable: true }, async (lock) => {
      if (!lock || !active) return;
      const saved = readSavedIds();
      if (saved) await pruneStaleStoredAssets(saved);
    })
    .catch(() => {
      /* Storage access denied. Leave durable assets alone. */
    });
  // No upload may start between the maintenance snapshot and its delete.
  const ready = new Promise<void>((resolve) => {
    void locks
      .request(name, { mode: "shared" }, () => {
        resolve();
        return lifetime;
      })
      .catch(() => resolve());
  });
  return {
    ready,
    close() {
      active = false;
      close();
    },
  };
}

export function newAssetId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return (
    "asset-" +
    Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")
  );
}

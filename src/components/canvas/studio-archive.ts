import type { CANVAS_ARTBOARDS } from "@/canvas-screens/manifest";
import { normalizeEffectProps } from "@/canvas-screens/effect-schemas";
import {
  deserializeDocumentWithStatus,
  serializeDocument,
  STUDIO_DOCUMENT_VERSION,
  type StudioDocument,
} from "./studio-document";
import {
  discardUpload,
  newAssetId,
  saveImageAsset,
  type AssetSaveResult,
} from "./studio-assets";

type Collection = "default" | "devl";
const legacyFormat = "canvasui.workspace.v1";
const format = "canvasui.workspace.v2";
const maxBytes = 64 * 1024 * 1024;
const invalid = "Invalid or unsupported Canvas file. Workspace unchanged.";

async function asDataUrl(url: string) {
  if (!url.startsWith("blob:") && !url.startsWith("data:image/"))
    throw new Error("Only local images can be included in a Canvas file.");
  const response = await fetch(url);
  if (!response.ok) throw new Error("Image could not be loaded.");
  const blob = await response.blob();
  if (!blob.type.startsWith("image/"))
    throw new Error("Unsupported image type.");
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
}

/** One file contains the local document and deduplicated image bytes.
 * Screen TSX remains in the project and is never evaluated from a file. */
export async function downloadWorkspace(
  doc: StudioDocument,
  manifest: typeof CANVAS_ARTBOARDS,
  collection: Collection,
) {
  const screens = manifest.map((screen) => screen.id).sort();
  const assets: string[] = [];
  const refs = new Map<string, number>();
  const shapes = [];
  for (const shape of doc.shapes) {
    if (shape.type !== "image") {
      shapes.push(shape);
      continue;
    }
    const url = shape.imageSrc;
    if (!url)
      throw new Error("Wait for missing images to load before saving a copy.");
    let index = refs.get(url);
    if (index === undefined) {
      index = assets.length;
      refs.set(url, index);
      assets.push(await asDataUrl(url));
    }
    shapes.push({ ...shape, assetId: String(index), imageSrc: undefined });
  }
  const documentData = JSON.parse(serializeDocument({ ...doc, shapes }));
  const data = new Blob(
    [
      JSON.stringify({
        format,
        collection,
        screens,
        document: documentData,
        assets,
      }),
    ],
    { type: "application/json" },
  );
  if (data.size > maxBytes)
    throw new Error("Canvas file exceeds the 64 MB limit.");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(data);
  link.download = "workspace.canvas.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

export async function readWorkspace(
  file: File,
  isCurrent: () => boolean,
  manifest: typeof CANVAS_ARTBOARDS,
  collection: Collection,
) {
  if (file.size > maxBytes)
    throw new Error("Canvas file exceeds the 64 MB limit.");
  const archive = JSON.parse(await file.text());
  const raw = archive?.document;
  if (
    (archive?.format !== format && archive?.format !== legacyFormat) ||
    raw?.version !== STUDIO_DOCUMENT_VERSION ||
    !Array.isArray(archive.assets) ||
    !raw.artboardOverrides ||
    ![raw.shapes, raw.mirrors, raw.flows, raw.pins].every(Array.isArray)
  )
    throw new Error(invalid);
  const sources = new Set(manifest.map((s) => s.id));
  if (archive.format === format) {
    if (archive.collection !== collection)
      throw new Error(
        "This file belongs to a different collection. Workspace unchanged.",
      );
    if (
      !Array.isArray(archive.screens) ||
      !archive.screens.every(
        (id: unknown) => typeof id === "string" && id.trim(),
      ) ||
      new Set(archive.screens).size !== archive.screens.length
    )
      throw new Error(invalid);
  }
  const parsed = deserializeDocumentWithStatus(
    JSON.stringify(raw),
    [],
    normalizeEffectProps,
    manifest,
  );
  if (parsed.status !== "ok") throw new Error(invalid);
  const doc = parsed.doc;
  const screens: string[] = archive.format === format ? archive.screens : [];
  const boards = new Set([...sources, ...doc.mirrors.map((m) => m.id)]);
  const nodes = new Set([...boards, ...doc.shapes.map((shape) => shape.id)]);
  if (
    screens.some((id) => !sources.has(id)) ||
    Object.keys(doc.artboardOverrides).some((id) => !sources.has(id)) ||
    doc.mirrors.some((m) => !sources.has(m.sourceId)) ||
    doc.pins.some((pin) => !boards.has(pin.artboardId)) ||
    doc.flows.some((flow) => !nodes.has(flow.fromId) || !nodes.has(flow.toId))
  )
    throw new Error(
      "This file depends on screens missing from the current project. Workspace unchanged.",
    );
  const staged = new Map<string, { id: string; saved: AssetSaveResult }>();
  const rollback = () => {
    for (const { id, saved } of staged.values()) discardUpload(id, saved);
  };
  try {
    for (const shape of doc.shapes) {
      if (shape.type !== "image") {
        delete shape.assetId;
        delete shape.imageSrc;
        continue;
      }
      const key = shape.assetId;
      if (!key || !/^(0|[1-9]\d*)$/.test(key) || shape.imageSrc)
        throw new Error(invalid);
      let record = staged.get(key);
      if (!record) {
        const src = archive.assets[Number(key)];
        if (
          typeof src !== "string" ||
          !/^data:image\/[a-z0-9.+-]+;base64,/i.test(src)
        )
          throw new Error(invalid);
        const blob = await (await fetch(src)).blob();
        const img = new Image();
        img.src = src;
        await img.decode();
        if (!isCurrent()) throw new Error("Opening cancelled.");
        const id = newAssetId();
        const saved = await saveImageAsset(id, blob);
        record = { id, saved };
        staged.set(key, record);
        if (!saved.ok)
          throw new Error("Image storage unavailable. Workspace unchanged.");
      }
      shape.assetId = record.id;
      shape.imageSrc = record.saved.objectUrl;
    }
    if (!isCurrent()) throw new Error("Opening cancelled.");
    return { doc, rollback };
  } catch (error) {
    rollback();
    throw error;
  }
}

export type DevicePreset = "desktop" | "tablet" | "mobile" | "card";
export type ThemeOverride = "inherit" | "light" | "dark";
export type ShapeType = "rectangle" | "ellipse" | "text" | "image" | "path";
export type Tool =
  | "move"
  | "hand"
  | "frame"
  | "ellipse"
  | "text"
  | "pen"
  | "image"
  | "comment"
  | "more";
export type InspectorTab = "design" | "prototype" | "inspect";
export type ResizeHandle = "nw" | "n" | "ne" | "w" | "e" | "sw" | "s" | "se";

export const STUDIO_DOCUMENT_VERSION = 2 as const;

export const DEVICE_DIMENSIONS: Record<
  DevicePreset,
  { label: string; width: number; height: number }
> = {
  desktop: { label: "Desktop", width: 1280, height: 800 },
  tablet: { label: "Tablet", width: 768, height: 960 },
  mobile: { label: "Mobile", width: 390, height: 780 },
  card: { label: "Card", width: 480, height: 420 },
};

const VALID_DEVICES = new Set<string>(Object.keys(DEVICE_DIMENSIONS));
const VALID_THEMES = new Set<string>(["inherit", "light", "dark"]);
const VALID_SHAPE_TYPES = new Set<string>([
  "rectangle",
  "ellipse",
  "text",
  "image",
  "path",
]);

export const SWATCHES = [
  "#3b82f6",
  "#8b5cf6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
] as const;

export const MIN_ARTBOARD_SIZE = { width: 240, height: 180 } as const;
export const MIN_SHAPE_SIZE = { width: 12, height: 12 } as const;

export interface ArtboardSpec {
  id: string;
  name: string;
  description?: string;
  device: DevicePreset;
  x: number;
  y: number;
  width: number;
  height: number;
  defaultTheme?: ThemeOverride;
  effect?: { slug: string; props?: Record<string, unknown> };
  usesEffects?: string[];
  snippets?: Partial<Record<string, string>>;
}

// Paths are child indexes under one screen, never selectors or executable CSS.
export const elementLimits = {
  x: [-10000, 10000],
  y: [-10000, 10000],
  width: [1, 10000],
  height: [1, 10000],
  fontSize: [1, 512],
  fontWeight: [1, 1000],
  radius: [0, 5000],
  opacity: [0, 100],
  padding: [0, 1000],
  gap: [0, 1000],
  tracking: [-100, 100],
} as const;
export type ElementStyle = Partial<
  Record<keyof typeof elementLimits, number>
> & {
  color?: string;
  background?: string;
  text?: string;
  align?: "left" | "center" | "right";
};
export interface ElementEdit extends ElementStyle {
  path: string;
  fingerprint: string;
}
function readElementEdits(raw: unknown): ElementEdit[] | undefined {
  if (!Array.isArray(raw)) return;
  const edits: ElementEdit[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (
      !isPlainObject(item) ||
      typeof item.path !== "string" ||
      !/^\d{1,5}(?:\.\d{1,5}){0,127}$/.test(item.path) ||
      seen.has(item.path) ||
      typeof item.fingerprint !== "string" ||
      !/^[a-z0-9]{1,12}$/.test(item.fingerprint)
    )
      continue;
    const edit: ElementEdit = {
      path: item.path,
      fingerprint: item.fingerprint,
    };
    for (const key of Object.keys(
      elementLimits,
    ) as (keyof typeof elementLimits)[]) {
      const value = item[key];
      const [min, max] = elementLimits[key];
      if (isFiniteNumber(value) && value >= min && value <= max)
        edit[key] = value;
    }
    for (const key of ["background", "color"] as const) {
      const value = item[key];
      if (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value))
        edit[key] = value;
    }
    if (typeof item.text === "string" && item.text.length <= 20000)
      edit.text = item.text;
    if (
      item.align === "left" ||
      item.align === "center" ||
      item.align === "right"
    )
      edit.align = item.align;
    seen.add(edit.path);
    edits.push(edit);
  }
  return edits;
}

export interface ArtboardOverride {
  elements?: ElementEdit[];
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  device?: DevicePreset;
  opacity?: number;
  visible?: boolean;
  locked?: boolean;
  effectSlug?: string | null;
  effectProps?: Record<string, unknown>;
  themeOverride?: ThemeOverride;
}

export interface ArtboardMirror {
  elements?: ElementEdit[];
  id: string;
  sourceId: string;
  name: string;
  device: DevicePreset;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity?: number;
  visible?: boolean;
  locked?: boolean;
  effectSlug?: string | null;
  effectProps?: Record<string, unknown>;
  themeOverride: ThemeOverride;
}

export interface ShapeNode {
  kind: "shape";
  id: string;
  type: ShapeType;
  x: number;
  y: number;
  width: number;
  height: number;
  fill: string;
  opacity: number;
  visible: boolean;
  locked: boolean;
  text?: string;
  /** Durable asset identifier persisted in IndexedDB (browser adapter). */
  assetId?: string;
  /** Runtime image source (hydrated blob: URL, data: URL, or external URL). */
  imageSrc?: string;
  points?: { x: number; y: number }[];
  strokeWidth?: number;
  name: string;
}

export interface ResolvedArtboardNode<S extends ArtboardSpec = ArtboardSpec> {
  kind: "artboard";
  id: string;
  sourceId: string;
  isMirror: boolean;
  name: string;
  description?: string;
  device: DevicePreset;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
  visible: boolean;
  locked: boolean;
  effectSlug?: string;
  effectProps?: Record<string, unknown>;
  themeOverride: ThemeOverride;
  definition: S;
  elements?: ElementEdit[];
}

export type ResolvedCanvasNode<S extends ArtboardSpec = ArtboardSpec> =
  ResolvedArtboardNode<S> | ShapeNode;

export interface StudioFlow {
  id: string;
  fromId: string;
  toId: string;
  label?: string;
}

export interface ReviewPin {
  id: string;
  artboardId: string;
  /** Normalized 0..1 X inside artboard. */
  rx: number;
  /** Normalized 0..1 Y inside artboard. */
  ry: number;
  note: string;
  resolved: boolean;
}

export interface StudioDocument {
  version?: number;
  nextIdSeq?: number;
  artboardOverrides: Record<string, ArtboardOverride>;
  mirrors: ArtboardMirror[];
  shapes: ShapeNode[];
  flows: StudioFlow[];
  pins: ReviewPin[];
}

export interface StudioHistory {
  past: StudioDocument[];
  present: StudioDocument;
  future: StudioDocument[];
}

export interface SnapGuide {
  axis: "x" | "y";
  position: number;
  start: number;
  end: number;
}

export interface DistanceGuide {
  axis: "x" | "y";
  from: number;
  to: number;
  cross: number;
  pixels: number;
}

export interface SnapResult {
  x: number;
  y: number;
  guides: SnapGuide[];
  distances: DistanceGuide[];
}

export interface ProjectedArtboardExport {
  id: string;
  sourceId: string;
  name: string;
  description?: string;
  device: DevicePreset;
  width: number;
  height: number;
  effectSlug?: string;
  effectProps?: Record<string, unknown>;
  usesEffects: string[];
  themeOverride: ThemeOverride;
  snippets?: Partial<Record<string, string>>;
}

export type MirrorSourceInput =
  | Pick<
      ResolvedArtboardNode,
      | "id"
      | "sourceId"
      | "opacity"
      | "name"
      | "device"
      | "width"
      | "height"
      | "x"
      | "y"
      | "effectSlug"
      | "effectProps"
      | "themeOverride"
      | "elements"
    >
  | Pick<
      ArtboardSpec,
      | "id"
      | "name"
      | "device"
      | "width"
      | "height"
      | "x"
      | "y"
      | "effect"
      | "defaultTheme"
    >;

export type EffectPropsNormalizer = (
  slug: string | null | undefined,
  props: Record<string, unknown> | undefined,
) => Record<string, unknown> | undefined;

export interface DeserializeDocumentResult {
  status: "empty" | "ok" | "recovered" | "corrupted" | "incompatible";
  doc: StudioDocument;
  recoveredIssues: string[];
}

const MAX_HISTORY = 50;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function cloneRecord(
  record?: Record<string, unknown>,
): Record<string, unknown> | undefined {
  if (!record) return undefined;
  return { ...record };
}

function extractTrailingNumber(id: string): number {
  const match = /-(\d+)$/.exec(id);
  const n = match ? Number(match[1]) : 0;
  return Number.isSafeInteger(n) && n < Number.MAX_SAFE_INTEGER - 1 ? n : 0;
}

export function collectDocumentIds(doc: StudioDocument): Set<string> {
  const ids = new Set<string>();
  for (const m of doc.mirrors) ids.add(m.id);
  for (const s of doc.shapes) {
    ids.add(s.id);
    if (s.assetId) ids.add(s.assetId);
  }
  for (const f of doc.flows) ids.add(f.id);
  for (const p of doc.pins) ids.add(p.id);
  return ids;
}

export function collectHistoryIds(
  history: StudioHistory,
  manifest: readonly ArtboardSpec[] = [],
): Set<string> {
  const ids = new Set(manifest.map((spec) => spec.id));
  const addFrom = (doc: StudioDocument) => {
    for (const id of collectDocumentIds(doc)) ids.add(id);
  };
  for (const d of history.past) addFrom(d);
  addFrom(history.present);
  for (const d of history.future) addFrom(d);
  return ids;
}

/** File-backed Artboards keep their public IDs. A local node gets the same
 * replacement across the entire history, including any references to it. */
export function reconcileManifestIds(
  history: StudioHistory,
  manifest: readonly ArtboardSpec[],
): StudioHistory {
  const fixed = new Set(manifest.map((spec) => spec.id));
  const remap = new Map<string, string>();
  const reserved = collectHistoryIds(history, manifest);
  for (const doc of [history.present, ...history.past, ...history.future]) {
    for (const { id } of [...doc.mirrors, ...doc.shapes]) {
      if (!fixed.has(id) || remap.has(id)) continue;
      const next = allocateStudioId(doc, "local", reserved).id;
      remap.set(id, next);
      reserved.add(next);
    }
  }
  if (!remap.size) return history;
  function reconcile(doc: StudioDocument): StudioDocument {
    const mirrorIds = new Set(doc.mirrors.map((m) => m.id));
    const local = (id: string) => remap.get(id) ?? id;
    const target = (id: string) => (mirrorIds.has(id) ? local(id) : id);
    return {
      ...doc,
      shapes: doc.shapes.map((s) => ({ ...s, id: local(s.id) })),
      mirrors: doc.mirrors.map((m) => ({ ...m, id: local(m.id) })),
      pins: doc.pins.map((p) => ({ ...p, artboardId: target(p.artboardId) })),
      flows: doc.flows.map((f) => ({
        ...f,
        fromId: target(f.fromId),
        toId: target(f.toId),
      })),
    };
  }
  return {
    past: history.past.map(reconcile),
    present: reconcile(history.present),
    future: history.future.map(reconcile),
  };
}

function computeMinimumNextSeq(
  doc: StudioDocument,
  reservedIds?: ReadonlySet<string>,
): number {
  let maxSeq =
    isFiniteNumber(doc.nextIdSeq) &&
    Number.isSafeInteger(doc.nextIdSeq) &&
    doc.nextIdSeq < Number.MAX_SAFE_INTEGER
      ? doc.nextIdSeq
      : 1;
  const check = (id: string) => {
    const n = extractTrailingNumber(id);
    if (n >= maxSeq && n < Number.MAX_SAFE_INTEGER - 1) maxSeq = n + 1;
  };
  for (const id of collectDocumentIds(doc)) check(id);
  if (reservedIds) {
    for (const id of reservedIds) check(id);
  }
  return Math.max(1, maxSeq);
}

/**
 * Allocates a durable unique ID that never collides with the current document
 * or any reserved IDs (such as states reachable via Undo/Redo).
 */
export function allocateStudioId(
  doc: StudioDocument,
  prefix: string,
  reservedIds?: ReadonlySet<string>,
): { id: string; nextIdSeq: number } {
  const used = collectDocumentIds(doc);
  if (reservedIds) {
    for (const id of reservedIds) used.add(id);
  }
  let seq = computeMinimumNextSeq(doc, reservedIds);
  let candidate = `${prefix}-${seq}`;
  while (used.has(candidate)) {
    seq = seq >= Number.MAX_SAFE_INTEGER - 1 ? 1 : seq + 1;
    candidate = `${prefix}-${seq}`;
  }
  return { id: candidate, nextIdSeq: seq + 1 };
}

export function createEmptyDocument(
  initialFlows: StudioFlow[] = [],
): StudioDocument {
  const base: StudioDocument = {
    version: STUDIO_DOCUMENT_VERSION,
    nextIdSeq: 1,
    artboardOverrides: {},
    mirrors: [],
    shapes: [],
    flows: initialFlows.map((f) => ({ ...f })),
    pins: [],
  };
  base.nextIdSeq = computeMinimumNextSeq(base);
  return base;
}

export function resolveStudioNodes<S extends ArtboardSpec>(
  manifest: readonly S[],
  doc: StudioDocument,
): ResolvedCanvasNode<S>[] {
  const byId = new Map(manifest.map((spec) => [spec.id, spec]));
  const artboards: ResolvedArtboardNode<S>[] = manifest.map((spec) => {
    const ov = doc.artboardOverrides[spec.id];
    const effectSlug =
      ov && "effectSlug" in ov
        ? (ov.effectSlug ?? undefined)
        : spec.effect?.slug;
    const effectProps =
      ov && "effectProps" in ov
        ? ov.effectProps
        : effectSlug === spec.effect?.slug
          ? spec.effect?.props
          : undefined;
    return {
      kind: "artboard",
      id: spec.id,
      sourceId: spec.id,
      isMirror: false,
      name: spec.name,
      description: spec.description,
      device: ov?.device ?? spec.device,
      x: ov?.x ?? spec.x,
      y: ov?.y ?? spec.y,
      width: ov?.width ?? spec.width,
      height: ov?.height ?? spec.height,
      opacity: ov?.opacity ?? 100,
      visible: ov?.visible ?? true,
      locked: ov?.locked ?? false,
      effectSlug,
      effectProps,
      elements: ov?.elements,
      themeOverride: ov?.themeOverride ?? spec.defaultTheme ?? "inherit",
      definition: spec,
    };
  });

  const mirrorNodes: ResolvedArtboardNode<S>[] = [];
  for (const mirror of doc.mirrors) {
    const spec = byId.get(mirror.sourceId);
    if (!spec) continue;
    const effectSlug =
      "effectSlug" in mirror
        ? (mirror.effectSlug ?? undefined)
        : spec.effect?.slug;
    const effectProps =
      "effectProps" in mirror
        ? mirror.effectProps
        : effectSlug === spec.effect?.slug
          ? spec.effect?.props
          : undefined;
    mirrorNodes.push({
      kind: "artboard",
      id: mirror.id,
      sourceId: mirror.sourceId,
      isMirror: true,
      name: mirror.name,
      description: spec.description,
      device: mirror.device,
      x: mirror.x,
      y: mirror.y,
      width: mirror.width,
      height: mirror.height,
      opacity: mirror.opacity ?? 100,
      visible: mirror.visible ?? true,
      locked: mirror.locked ?? false,
      effectSlug,
      effectProps,
      elements: mirror.elements,
      themeOverride: mirror.themeOverride,
      definition: spec,
    });
  }

  return [...artboards, ...mirrorNodes, ...doc.shapes];
}

export function projectArtboardForExport<S extends ArtboardSpec>(
  node: ResolvedArtboardNode<S>,
): ProjectedArtboardExport {
  const effects = new Set<string>(node.definition.usesEffects ?? []);
  if (node.effectSlug) effects.add(node.effectSlug);
  return {
    id: node.id,
    sourceId: node.sourceId,
    name: node.name,
    description: node.description,
    device: node.device,
    width: Math.round(node.width),
    height: Math.round(node.height),
    effectSlug: node.effectSlug,
    effectProps: node.effectProps,
    usesEffects: [...effects],
    themeOverride: node.themeOverride,
    snippets: node.definition.snippets,
  };
}

function hasGeometryChange(patch: ArtboardOverride): boolean {
  return (
    "x" in patch ||
    "y" in patch ||
    "width" in patch ||
    "height" in patch ||
    "elements" in patch ||
    "device" in patch
  );
}

function unchanged(before: object, patch: object): boolean {
  return Object.entries(patch).every(([key, value]) => {
    const current = Reflect.get(before, key);
    return (
      Object.is(current, value) ||
      (key === "effectProps" &&
        isPlainObject(current) &&
        isPlainObject(value) &&
        Object.keys(current).length === Object.keys(value).length &&
        unchanged(current, value))
    );
  });
}

export function updateArtboard(
  doc: StudioDocument,
  id: string,
  patch: ArtboardOverride,
): StudioDocument {
  const mirrorIndex = doc.mirrors.findIndex((m) => m.id === id);
  const current = doc.mirrors[mirrorIndex] ?? doc.artboardOverrides[id] ?? {};
  if ((current.locked && hasGeometryChange(patch)) || unchanged(current, patch))
    return doc;
  if (mirrorIndex !== -1) {
    const nextMirrors = doc.mirrors.map((m) =>
      m.id === id ? { ...m, ...patch } : m,
    );
    return { ...doc, mirrors: nextMirrors };
  }
  const prev = doc.artboardOverrides[id] ?? {};
  return {
    ...doc,
    artboardOverrides: {
      ...doc.artboardOverrides,
      [id]: { ...prev, ...patch },
    },
  };
}

export function addShape(
  doc: StudioDocument,
  shape: ShapeNode,
  reservedIds?: ReadonlySet<string>,
): StudioDocument {
  const used = collectDocumentIds(doc);
  if (reservedIds) {
    for (const id of reservedIds) used.add(id);
  }
  let finalShape = shape;
  let nextIdSeq = Math.max(
    computeMinimumNextSeq(doc, reservedIds),
    extractTrailingNumber(shape.id) + 1,
  );
  if (!shape.id || used.has(shape.id)) {
    const allocated = allocateStudioId(doc, shape.type, reservedIds);
    finalShape = { ...shape, id: allocated.id };
    nextIdSeq = allocated.nextIdSeq;
  }
  return {
    ...doc,
    nextIdSeq,
    shapes: [...doc.shapes, finalShape],
  };
}

export function updateShape(
  doc: StudioDocument,
  id: string,
  patch: Partial<ShapeNode>,
): StudioDocument {
  const target = doc.shapes.find((s) => s.id === id);
  if (
    !target ||
    (target.locked && hasGeometryChange(patch)) ||
    unchanged(target, patch)
  )
    return doc;
  return {
    ...doc,
    shapes: doc.shapes.map((s) => (s.id === id ? { ...s, ...patch } : s)),
  };
}

export function clearShapes(doc: StudioDocument): StudioDocument {
  const shapes = doc.shapes.filter((s) => s.locked);
  return shapes.length === doc.shapes.length ? doc : { ...doc, shapes };
}

export function deleteNode(
  doc: StudioDocument,
  id: string,
): { doc: StudioDocument; revokedUrls: string[] } {
  const targetShape = doc.shapes.find((s) => s.id === id);
  const target = targetShape ?? doc.mirrors.find((m) => m.id === id);
  if (!target || target.locked) return { doc, revokedUrls: [] };
  const nextShapes = doc.shapes.filter((s) => s.id !== id);
  const revokedUrls: string[] = [];

  if (targetShape?.imageSrc?.startsWith("blob:")) {
    const stillUsedInDoc = nextShapes.some(
      (s) =>
        s.imageSrc === targetShape.imageSrc ||
        (targetShape.assetId && s.assetId === targetShape.assetId),
    );
    if (!stillUsedInDoc) {
      revokedUrls.push(targetShape.imageSrc);
    }
  }

  const nextMirrors = doc.mirrors.filter((m) => m.id !== id);
  const removedMirror = nextMirrors.length !== doc.mirrors.length;
  const nextFlows = removedMirror
    ? doc.flows.filter((f) => f.fromId !== id && f.toId !== id)
    : doc.flows;
  const nextPins = removedMirror
    ? doc.pins.filter((p) => p.artboardId !== id)
    : doc.pins;

  return {
    doc: {
      ...doc,
      shapes: nextShapes,
      mirrors: nextMirrors,
      flows: nextFlows,
      pins: nextPins,
    },
    revokedUrls,
  };
}

function stripMirrorSuffix(name: string): string {
  return name.replace(/\s·\s(?:Mobile|Dark|Light)$/, "");
}

/** Duplicate a screen as a linked local instance. Its geometry, theme and
 * appearance are independent. Source ownership and pins stay with the original. */
export function duplicateStudioNode(
  doc: StudioDocument,
  source: ResolvedCanvasNode,
  nodes: readonly ResolvedCanvasNode[],
  reserved: ReadonlySet<string>,
) {
  if (source.kind === "shape") {
    let offset = 28;
    while (
      doc.shapes.some(
        (s) => s.x === source.x + offset && s.y === source.y + offset,
      )
    )
      offset += 28;
    const next = addShape(
      doc,
      {
        ...source,
        id: "",
        x: source.x + offset,
        y: source.y + offset,
        visible: true,
        locked: false,
        name: source.name + " Copy",
        points: source.points?.map((p) => ({ ...p })),
      },
      reserved,
    );
    return { doc: next, id: next.shapes.at(-1)!.id };
  }
  const copy = createMirror(doc, source, "copy", nodes, 64, reserved);
  return { doc: copy.doc, id: copy.mirror.id };
}

export function createMirror(
  doc: StudioDocument,
  source: MirrorSourceInput,
  variant: "mobile" | "dark" | "light" | "copy",
  existingNodes: readonly { x: number; y: number; width: number }[],
  gap = 100,
  reservedIds?: ReadonlySet<string>,
): { doc: StudioDocument; mirror: ArtboardMirror } {
  const isResolved = "sourceId" in source;
  const canonicalSourceId = isResolved ? source.sourceId : source.id;
  const baseName = stripMirrorSuffix(source.name);

  const sameRowNodes = existingNodes.filter(
    (item) => Math.abs(item.y - source.y) < 360,
  );
  const peers = sameRowNodes.length > 0 ? sameRowNodes : existingNodes;
  const rightEdge = peers.reduce(
    (max, item) => Math.max(max, item.x + item.width),
    source.x + source.width,
  );

  const dims =
    variant === "mobile"
      ? DEVICE_DIMENSIONS.mobile
      : { width: Math.round(source.width), height: Math.round(source.height) };
  const suffix =
    variant === "mobile"
      ? "Mobile"
      : variant === "dark"
        ? "Dark"
        : variant === "copy"
          ? "Copy"
          : "Light";

  const allocated = allocateStudioId(
    doc,
    `${canonicalSourceId}-mirror-${variant}`,
    reservedIds,
  );

  const resolvedEffectSlug = isResolved
    ? (source.effectSlug ?? null)
    : (source.effect?.slug ?? null);
  const resolvedEffectProps = isResolved
    ? cloneRecord(source.effectProps)
    : cloneRecord(source.effect?.props);
  const resolvedBaseTheme: ThemeOverride = isResolved
    ? source.themeOverride
    : (source.defaultTheme ?? "inherit");

  const mirror: ArtboardMirror = {
    id: allocated.id,
    sourceId: canonicalSourceId,
    name: `${baseName} · ${suffix}`,
    device: variant === "mobile" ? "mobile" : source.device,
    x: Math.round(rightEdge + gap),
    y: Math.round(source.y),
    width: dims.width,
    height: dims.height,
    ...(isResolved ? { opacity: source.opacity } : {}),
    ...(isResolved && source.elements ? { elements: source.elements } : {}),
    effectSlug: resolvedEffectSlug,
    effectProps: resolvedEffectProps,
    themeOverride:
      variant === "dark"
        ? "dark"
        : variant === "light"
          ? "light"
          : resolvedBaseTheme,
  };
  return {
    doc: {
      ...doc,
      nextIdSeq: allocated.nextIdSeq,
      mirrors: [...doc.mirrors, mirror],
    },
    mirror,
  };
}

/**
 * Reversible layout reset (F12): restores artboard positions/dimensions and
 * reflows mirrors beside their source artboards while preserving Shapes, Pins,
 * Mirrors, Flows, Effect tuning, and Theme overrides.
 */
export function resetCanvasLayout(
  doc: StudioDocument,
  manifest: readonly ArtboardSpec[],
  gap = 100,
): StudioDocument {
  const nextOverrides: Record<string, ArtboardOverride> = {};
  for (const [id, ov] of Object.entries(doc.artboardOverrides)) {
    if (ov.locked) {
      nextOverrides[id] = ov;
      continue;
    }
    const preserved: ArtboardOverride = {};
    if (ov.elements) preserved.elements = ov.elements;
    if (ov.opacity !== undefined) preserved.opacity = ov.opacity;
    if (ov.visible !== undefined) preserved.visible = ov.visible;
    if (ov.locked !== undefined) preserved.locked = ov.locked;
    if ("effectSlug" in ov) preserved.effectSlug = ov.effectSlug;
    if ("effectProps" in ov)
      preserved.effectProps = cloneRecord(ov.effectProps);
    if (ov.themeOverride !== undefined)
      preserved.themeOverride = ov.themeOverride;
    if (Object.keys(preserved).length > 0) {
      nextOverrides[id] = preserved;
    }
  }

  const byId = new Map(manifest.map((spec) => [spec.id, spec]));
  const placed: { x: number; y: number; width: number }[] = manifest.map(
    (s) => {
      const ov = nextOverrides[s.id];
      return { x: ov?.x ?? s.x, y: ov?.y ?? s.y, width: ov?.width ?? s.width };
    },
  );
  placed.push(...doc.mirrors.filter((m) => m.locked));

  const nextMirrors = doc.mirrors.map((mirror) => {
    const source = byId.get(mirror.sourceId);
    if (!source || mirror.locked) return mirror;
    const sameRow = placed.filter((item) => Math.abs(item.y - source.y) < 360);
    const peers = sameRow.length > 0 ? sameRow : placed;
    const rightEdge = peers.reduce(
      (max, item) => Math.max(max, item.x + item.width),
      source.x + source.width,
    );
    const nextX = Math.round(rightEdge + gap);
    const nextY = Math.round(source.y);
    placed.push({ x: nextX, y: nextY, width: mirror.width });
    return { ...mirror, x: nextX, y: nextY };
  });

  return {
    ...doc,
    artboardOverrides: nextOverrides,
    mirrors: nextMirrors,
  };
}

export function addFlow(
  doc: StudioDocument,
  flow: Omit<StudioFlow, "id"> & { id?: string },
  reservedIds?: ReadonlySet<string>,
): StudioDocument {
  const used = collectDocumentIds(doc);
  if (reservedIds) {
    for (const id of reservedIds) used.add(id);
  }
  let id = flow.id;
  let nextIdSeq = computeMinimumNextSeq(doc, reservedIds);
  if (!id || used.has(id)) {
    const allocated = allocateStudioId(doc, "flow", reservedIds);
    id = allocated.id;
    nextIdSeq = allocated.nextIdSeq;
  } else {
    nextIdSeq = Math.max(nextIdSeq, extractTrailingNumber(id) + 1);
  }
  return {
    ...doc,
    nextIdSeq,
    flows: [...doc.flows, { ...flow, id }],
  };
}

export function removeFlow(
  doc: StudioDocument,
  flowId: string,
): StudioDocument {
  return {
    ...doc,
    flows: doc.flows.filter((f) => f.id !== flowId),
  };
}

export function resizeNodeRect(
  origin: { x: number; y: number; width: number; height: number },
  handle: ResizeHandle,
  dx: number,
  dy: number,
  kind: "artboard" | "shape",
): { x: number; y: number; width: number; height: number } {
  const minW =
    kind === "artboard" ? MIN_ARTBOARD_SIZE.width : MIN_SHAPE_SIZE.width;
  const minH =
    kind === "artboard" ? MIN_ARTBOARD_SIZE.height : MIN_SHAPE_SIZE.height;
  let { x, y, width, height } = origin;

  if (handle.includes("e")) {
    width = Math.max(minW, origin.width + dx);
  }
  if (handle.includes("s")) {
    height = Math.max(minH, origin.height + dy);
  }
  if (handle.includes("w")) {
    const nextW = Math.max(minW, origin.width - dx);
    x = origin.x + (origin.width - nextW);
    width = nextW;
  }
  if (handle.includes("n")) {
    const nextH = Math.max(minH, origin.height - dy);
    y = origin.y + (origin.height - nextH);
    height = nextH;
  }

  return { x, y, width, height };
}

/**
 * Explicit-anchor magnetic snap (F14): each candidate explicitly pairs
 * a peer edge/center with a moving edge/center so equal coordinate values
 * never misidentify the moving anchor.
 */
export function computeSnap(
  moving: { x: number; y: number; width: number; height: number },
  peers: readonly {
    id: string;
    x: number;
    y: number;
    width: number;
    height: number;
  }[],
  zoom: number,
  thresholdPx = 7,
): SnapResult {
  const threshold = thresholdPx / Math.max(zoom, 0.2);
  let snapX = moving.x;
  let snapY = moving.y;
  let bestDx = Infinity;
  let bestDy = Infinity;
  const guides: SnapGuide[] = [];
  const distances: DistanceGuide[] = [];

  const mLeft = moving.x;
  const mRight = moving.x + moving.width;
  const mCx = moving.x + moving.width / 2;
  const mTop = moving.y;
  const mBottom = moving.y + moving.height;
  const mCy = moving.y + moving.height / 2;

  let matchedX: SnapGuide | null = null;
  let matchedY: SnapGuide | null = null;

  for (const peer of peers) {
    const pLeft = peer.x;
    const pRight = peer.x + peer.width;
    const pCx = peer.x + peer.width / 2;
    const pTop = peer.y;
    const pBottom = peer.y + peer.height;
    const pCy = peer.y + peer.height / 2;

    const xPairs: readonly { linePos: number; movingAnchor: number }[] = [
      { linePos: pLeft, movingAnchor: mLeft },
      { linePos: pRight, movingAnchor: mRight },
      { linePos: pCx, movingAnchor: mCx },
      { linePos: pLeft, movingAnchor: mRight },
      { linePos: pRight, movingAnchor: mLeft },
    ];

    for (const { linePos, movingAnchor } of xPairs) {
      const delta = linePos - movingAnchor;
      const dist = Math.abs(delta);
      if (dist <= threshold && dist < bestDx) {
        bestDx = dist;
        snapX = moving.x + delta;
        matchedX = {
          axis: "x",
          position: linePos,
          start: Math.min(mTop, pTop) - 24,
          end: Math.max(mBottom, pBottom) + 24,
        };
      }
    }

    const yPairs: readonly { linePos: number; movingAnchor: number }[] = [
      { linePos: pTop, movingAnchor: mTop },
      { linePos: pBottom, movingAnchor: mBottom },
      { linePos: pCy, movingAnchor: mCy },
      { linePos: pTop, movingAnchor: mBottom },
      { linePos: pBottom, movingAnchor: mTop },
    ];

    for (const { linePos, movingAnchor } of yPairs) {
      const delta = linePos - movingAnchor;
      const dist = Math.abs(delta);
      if (dist <= threshold && dist < bestDy) {
        bestDy = dist;
        snapY = moving.y + delta;
        matchedY = {
          axis: "y",
          position: linePos,
          start: Math.min(mLeft, pLeft) - 24,
          end: Math.max(mRight, pRight) + 24,
        };
      }
    }
  }

  if (matchedX) guides.push(matchedX);
  if (matchedY) guides.push(matchedY);

  const finalRight = snapX + moving.width;
  const finalBottom = snapY + moving.height;
  for (const peer of peers) {
    const overlapY =
      Math.min(finalBottom, peer.y + peer.height) - Math.max(snapY, peer.y);
    if (overlapY > 0) {
      const pRight = peer.x + peer.width;
      const cross =
        (Math.max(snapY, peer.y) +
          Math.min(finalBottom, peer.y + peer.height)) /
        2;
      if (snapX >= pRight && snapX - pRight <= 320) {
        distances.push({
          axis: "x",
          from: pRight,
          to: snapX,
          cross,
          pixels: Math.round(snapX - pRight),
        });
      } else if (peer.x >= finalRight && peer.x - finalRight <= 320) {
        distances.push({
          axis: "x",
          from: finalRight,
          to: peer.x,
          cross,
          pixels: Math.round(peer.x - finalRight),
        });
      }
    }
  }

  return { x: snapX, y: snapY, guides, distances };
}

export function addReviewPin(
  doc: StudioDocument,
  pin: Omit<ReviewPin, "resolved" | "id"> & { id?: string },
  reservedIds?: ReadonlySet<string>,
): StudioDocument {
  const used = collectDocumentIds(doc);
  if (reservedIds) {
    for (const id of reservedIds) used.add(id);
  }
  let id = pin.id;
  let nextIdSeq = computeMinimumNextSeq(doc, reservedIds);
  if (!id || used.has(id)) {
    const allocated = allocateStudioId(doc, "pin", reservedIds);
    id = allocated.id;
    nextIdSeq = allocated.nextIdSeq;
  } else {
    nextIdSeq = Math.max(nextIdSeq, extractTrailingNumber(id) + 1);
  }
  return {
    ...doc,
    nextIdSeq,
    pins: [
      ...doc.pins,
      {
        ...pin,
        id,
        rx: clamp(pin.rx, 0, 1),
        ry: clamp(pin.ry, 0, 1),
        resolved: false,
      },
    ],
  };
}

export function updateReviewPin(
  doc: StudioDocument,
  id: string,
  patch: Partial<Pick<ReviewPin, "note" | "resolved">>,
): StudioDocument {
  return {
    ...doc,
    pins: doc.pins.map((p) => (p.id === id ? { ...p, ...patch } : p)),
  };
}

export function removeReviewPin(
  doc: StudioDocument,
  id: string,
): StudioDocument {
  return {
    ...doc,
    pins: doc.pins.filter((p) => p.id !== id),
  };
}

export function buildReviewPrompt<S extends ArtboardSpec>(
  nodes: readonly ResolvedCanvasNode<S>[],
  pins: readonly ReviewPin[],
): string {
  const openPins = pins.filter((p) => !p.resolved);
  const artboardById = new Map<string, ResolvedArtboardNode<S>>();
  for (const node of nodes) {
    if (node.kind === "artboard") artboardById.set(node.id, node);
  }

  const lines: string[] = [
    "# Canvas Studio Design Review",
    "",
    "Apply the pinned design review notes below to the corresponding screens in `src/canvas-screens/screens/`:",
    "",
  ];

  const grouped = new Map<string, ReviewPin[]>();
  for (const pin of openPins) {
    const list = grouped.get(pin.artboardId) ?? [];
    list.push(pin);
    grouped.set(pin.artboardId, list);
  }

  for (const [artboardId, list] of grouped.entries()) {
    const ab = artboardById.get(artboardId);
    lines.push(
      ab
        ? `## ${ab.name} (\`src/canvas-screens/screens/${ab.sourceId}.tsx\`)`
        : `## Missing Artboard ${artboardId} — recover its source before applying these notes`,
    );
    if (ab) {
      const effectInfo = ab.effectSlug
        ? ` · Effect: \`${ab.effectSlug}\`${ab.effectProps ? ` ${JSON.stringify(ab.effectProps)}` : ""}`
        : "";
      lines.push(
        `- Viewport: ${Math.round(ab.width)}×${Math.round(ab.height)} (${ab.device}) · Theme: ${ab.themeOverride}${effectInfo}`,
      );
    }
    list.forEach((pin, idx) => {
      const pctX = Math.round(pin.rx * 100);
      const pctY = Math.round(pin.ry * 100);
      lines.push(`${idx + 1}. **(${pctX}%, ${pctY}%)**: ${pin.note}`);
    });
    lines.push("");
  }

  if (openPins.length === 0) {
    lines.push("_No open review pins._");
  }

  return lines.join("\n").trimEnd();
}

/** Explicit handoff. Component definitions, source files, blobs and private
 * browser asset identifiers are never part of this projection. */
export function projectStudioContext(
  nodes: readonly ResolvedCanvasNode[],
  doc: StudioDocument,
  selectedId: string | null,
  tab: InspectorTab,
) {
  return {
    schema: "canvasui.studio.context.v1",
    selectedId: nodes.some((node) => node.id === selectedId)
      ? selectedId
      : null,
    tab,
    nodes: nodes.map((node) => {
      const { id, name, kind, x, y, width, height, visible, locked, opacity } =
        node;
      const base = {
        id,
        name,
        kind,
        x,
        y,
        width,
        height,
        visible,
        locked,
        opacity,
      };
      if (node.kind === "shape") {
        const { type, fill, text, points, strokeWidth } = node;
        return { ...base, type, fill, text, points, strokeWidth };
      }
      const {
        sourceId,
        isMirror,
        device,
        themeOverride,
        effectSlug,
        effectProps,
      } = node;
      return {
        ...base,
        ...(node.elements?.length ? { elements: node.elements } : {}),
        sourceId,
        isMirror,
        device,
        themeOverride,
        effectSlug,
        effectProps,
      };
    }),
    flows: doc.flows,
    pins: doc.pins,
  };
}

export function createStudioHistory(initial: StudioDocument): StudioHistory {
  return { past: [], present: initial, future: [] };
}

export function commitHistory(
  history: StudioHistory,
  next: StudioDocument,
): StudioHistory {
  if (next === history.present) return history;
  const past = [...history.past, history.present].slice(-MAX_HISTORY);
  return { past, present: next, future: [] };
}

export function undoHistory(history: StudioHistory): StudioHistory {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1]!;
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future].slice(0, MAX_HISTORY),
  };
}

export function redoHistory(history: StudioHistory): StudioHistory {
  if (history.future.length === 0) return history;
  const next = history.future[0]!;
  return {
    past: [...history.past, history.present].slice(-MAX_HISTORY),
    present: next,
    future: history.future.slice(1),
  };
}

/**
 * Pure reference tracking across the active document AND all Undo/Redo states (F03).
 */
export function collectReferencedAssets(history: StudioHistory): {
  assetIds: Set<string>;
  blobUrls: Set<string>;
} {
  const assetIds = new Set<string>();
  const blobUrls = new Set<string>();
  const scan = (doc: StudioDocument) => {
    for (const s of doc.shapes) {
      if (s.assetId) assetIds.add(s.assetId);
      if (s.imageSrc?.startsWith("blob:")) blobUrls.add(s.imageSrc);
    }
  };
  for (const d of history.past) scan(d);
  scan(history.present);
  for (const d of history.future) scan(d);
  return { assetIds, blobUrls };
}

export function findOrphanedAssets(
  prevHistory: StudioHistory,
  nextHistory: StudioHistory,
): { assetIds: string[]; blobUrls: string[] } {
  const before = collectReferencedAssets(prevHistory);
  const after = collectReferencedAssets(nextHistory);
  const assetIds: string[] = [];
  const blobUrls: string[] = [];
  for (const id of before.assetIds) {
    if (!after.assetIds.has(id)) assetIds.push(id);
  }
  for (const url of before.blobUrls) {
    if (!after.blobUrls.has(url)) blobUrls.push(url);
  }
  return { assetIds, blobUrls };
}

/**
 * Hydrates runtime imageSrc URLs for shapes referencing durable assetIds
 * across every state in history (immutable pure transition).
 */
export function hydrateHistoryAssets(
  history: StudioHistory,
  assetUrlMap: ReadonlyMap<string, string>,
): StudioHistory {
  if (assetUrlMap.size === 0) return history;
  const hydrateDoc = (doc: StudioDocument): StudioDocument => {
    let changed = false;
    const shapes = doc.shapes.map((s) => {
      if (s.type !== "image" || !s.assetId) return s;
      const url = assetUrlMap.get(s.assetId);
      if (!url || s.imageSrc === url) return s;
      changed = true;
      return { ...s, imageSrc: url };
    });
    return changed ? { ...doc, shapes } : doc;
  };
  return {
    past: history.past.map(hydrateDoc),
    present: hydrateDoc(history.present),
    future: history.future.map(hydrateDoc),
  };
}

export function serializeDocument(doc: StudioDocument): string {
  const persistedShapes: ShapeNode[] = [];
  for (const shape of doc.shapes) {
    if (shape.type === "image") {
      if (shape.assetId) {
        // Durable IndexedDB asset: omit ephemeral blob: URL from JSON; rehydrated on load.
        const copy: ShapeNode = { ...shape };
        if (copy.imageSrc?.startsWith("blob:")) {
          delete copy.imageSrc;
        }
        persistedShapes.push(copy);
        continue;
      }
      if (shape.imageSrc?.startsWith("blob:")) {
        // Unsaved ephemeral blob without durable assetId cannot survive reload.
        continue;
      }
    }
    persistedShapes.push(shape);
  }

  return JSON.stringify({
    version: STUDIO_DOCUMENT_VERSION,
    nextIdSeq: computeMinimumNextSeq(doc),
    artboardOverrides: doc.artboardOverrides,
    mirrors: doc.mirrors,
    shapes: persistedShapes,
    flows: doc.flows,
    pins: doc.pins,
  });
}

function sanitizeOverride(
  raw: unknown,
  normalizeEffect?: EffectPropsNormalizer,
  inheritedSlug?: string,
): ArtboardOverride | null {
  if (!isPlainObject(raw)) return null;
  const ov: ArtboardOverride = {};
  if (Array.isArray(raw.elements)) ov.elements = readElementEdits(raw.elements);
  if (isFiniteNumber(raw.x)) ov.x = raw.x;
  if (isFiniteNumber(raw.y)) ov.y = raw.y;
  if (isFiniteNumber(raw.width) && raw.width >= MIN_ARTBOARD_SIZE.width) {
    ov.width = raw.width;
  }
  if (isFiniteNumber(raw.height) && raw.height >= MIN_ARTBOARD_SIZE.height) {
    ov.height = raw.height;
  }
  if (typeof raw.device === "string" && VALID_DEVICES.has(raw.device)) {
    ov.device = raw.device as DevicePreset;
  }
  if (isFiniteNumber(raw.opacity)) ov.opacity = clamp(raw.opacity, 0, 100);
  if (typeof raw.visible === "boolean") ov.visible = raw.visible;
  if (typeof raw.locked === "boolean") ov.locked = raw.locked;
  if (typeof raw.effectSlug === "string" || raw.effectSlug === null) {
    ov.effectSlug = raw.effectSlug;
  }
  if (isPlainObject(raw.effectProps)) {
    const normalized = normalizeEffect
      ? normalizeEffect(
          "effectSlug" in ov ? ov.effectSlug : inheritedSlug,
          raw.effectProps,
        )
      : { ...raw.effectProps };
    ov.effectProps = normalized ?? {};
  }
  if (
    typeof raw.themeOverride === "string" &&
    VALID_THEMES.has(raw.themeOverride)
  ) {
    ov.themeOverride = raw.themeOverride as ThemeOverride;
  }
  return ov;
}

export function deserializeDocumentWithStatus(
  raw: string | null,
  fallbackFlows: StudioFlow[],
  normalizeEffect?: EffectPropsNormalizer,
  manifest: readonly ArtboardSpec[] = [],
): DeserializeDocumentResult {
  if (!raw) {
    return {
      status: "empty",
      doc: createEmptyDocument(fallbackFlows),
      recoveredIssues: [],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      status: "corrupted",
      doc: createEmptyDocument(fallbackFlows),
      recoveredIssues: ["Saved document JSON could not be parsed."],
    };
  }

  if (!isPlainObject(parsed)) {
    return {
      status: "corrupted",
      doc: createEmptyDocument(fallbackFlows),
      recoveredIssues: ["Saved document root must be an object."],
    };
  }

  if (
    parsed.version !== undefined &&
    parsed.version !== 1 &&
    parsed.version !== STUDIO_DOCUMENT_VERSION
  ) {
    return {
      status: "incompatible",
      doc: createEmptyDocument(fallbackFlows),
      recoveredIssues: [
        "This document version is not supported. The original is preserved.",
      ],
    };
  }

  const inherited = new Map(manifest.map((s) => [s.id, s.effect?.slug]));
  const issues: string[] = [];
  const artboardOverrides: Record<string, ArtboardOverride> =
    Object.create(null);
  if (parsed.artboardOverrides !== undefined) {
    if (isPlainObject(parsed.artboardOverrides)) {
      for (const [key, val] of Object.entries(parsed.artboardOverrides)) {
        const sanitized = sanitizeOverride(
          val,
          normalizeEffect,
          inherited.get(key),
        );
        if (sanitized) artboardOverrides[key] = sanitized;
        else issues.push(`Dropped invalid artboard override "${key}".`);
      }
    } else {
      issues.push("Ignored non-object artboardOverrides.");
    }
  }

  const seenNodeIds = new Set<string>();
  const mirrors: ArtboardMirror[] = [];
  if (parsed.mirrors !== undefined) {
    if (Array.isArray(parsed.mirrors)) {
      for (const entry of parsed.mirrors) {
        if (
          !isPlainObject(entry) ||
          typeof entry.id !== "string" ||
          !entry.id.trim() ||
          typeof entry.sourceId !== "string" ||
          !entry.sourceId.trim() ||
          !isFiniteNumber(entry.x) ||
          !isFiniteNumber(entry.y) ||
          !isFiniteNumber(entry.width) ||
          !isFiniteNumber(entry.height)
        ) {
          issues.push("Dropped malformed mirror entry.");
          continue;
        }
        if (seenNodeIds.has(entry.id)) {
          issues.push(`Dropped duplicate mirror id "${entry.id}".`);
          continue;
        }
        seenNodeIds.add(entry.id);
        const device: DevicePreset =
          typeof entry.device === "string" && VALID_DEVICES.has(entry.device)
            ? (entry.device as DevicePreset)
            : "desktop";
        const themeOverride: ThemeOverride =
          typeof entry.themeOverride === "string" &&
          VALID_THEMES.has(entry.themeOverride)
            ? (entry.themeOverride as ThemeOverride)
            : "inherit";
        const effectSlug =
          typeof entry.effectSlug === "string" || entry.effectSlug === null
            ? entry.effectSlug
            : undefined;
        const effectProps = isPlainObject(entry.effectProps)
          ? normalizeEffect
            ? (normalizeEffect(
                effectSlug === undefined
                  ? inherited.get(entry.sourceId)
                  : effectSlug,
                entry.effectProps,
              ) ?? {})
            : { ...entry.effectProps }
          : undefined;
        mirrors.push({
          ...(Array.isArray(entry.elements)
            ? { elements: readElementEdits(entry.elements) }
            : {}),
          id: entry.id,
          sourceId: entry.sourceId,
          name:
            typeof entry.name === "string" && entry.name.trim()
              ? entry.name
              : entry.id,
          device,
          x: entry.x,
          y: entry.y,
          width: Math.max(MIN_ARTBOARD_SIZE.width, entry.width),
          height: Math.max(MIN_ARTBOARD_SIZE.height, entry.height),
          opacity: isFiniteNumber(entry.opacity)
            ? clamp(entry.opacity, 0, 100)
            : 100,
          visible: typeof entry.visible === "boolean" ? entry.visible : true,
          locked: typeof entry.locked === "boolean" ? entry.locked : false,
          ...(effectSlug !== undefined ? { effectSlug } : {}),
          ...(effectProps !== undefined ? { effectProps } : {}),
          themeOverride,
        });
      }
    } else {
      issues.push("Ignored non-array mirrors.");
    }
  }

  const shapes: ShapeNode[] = [];
  if (parsed.shapes !== undefined) {
    if (Array.isArray(parsed.shapes)) {
      for (const entry of parsed.shapes) {
        if (
          !isPlainObject(entry) ||
          typeof entry.id !== "string" ||
          !entry.id.trim() ||
          typeof entry.type !== "string" ||
          !VALID_SHAPE_TYPES.has(entry.type) ||
          !isFiniteNumber(entry.x) ||
          !isFiniteNumber(entry.y) ||
          !isFiniteNumber(entry.width) ||
          !isFiniteNumber(entry.height)
        ) {
          issues.push("Dropped malformed shape entry.");
          continue;
        }
        if (seenNodeIds.has(entry.id)) {
          issues.push(`Dropped duplicate shape id "${entry.id}".`);
          continue;
        }
        const shapeType = entry.type as ShapeType;
        let points: { x: number; y: number }[] | undefined;
        if (shapeType === "path") {
          if (!Array.isArray(entry.points)) {
            issues.push(`Dropped path shape "${entry.id}" missing points.`);
            continue;
          }
          points = entry.points
            .filter(
              (pt): pt is { x: number; y: number } =>
                isPlainObject(pt) &&
                isFiniteNumber(pt.x) &&
                isFiniteNumber(pt.y),
            )
            .map((pt) => ({ x: pt.x, y: pt.y }));
          if (points.length < 2) {
            issues.push(
              `Dropped path shape "${entry.id}" with <2 valid points.`,
            );
            continue;
          }
        }
        seenNodeIds.add(entry.id);
        shapes.push({
          kind: "shape",
          id: entry.id,
          type: shapeType,
          x: entry.x,
          y: entry.y,
          width: Math.max(MIN_SHAPE_SIZE.width, entry.width),
          height: Math.max(MIN_SHAPE_SIZE.height, entry.height),
          fill:
            typeof entry.fill === "string" && entry.fill.trim()
              ? entry.fill
              : SWATCHES[0],
          opacity: isFiniteNumber(entry.opacity)
            ? clamp(entry.opacity, 0, 100)
            : 100,
          visible: typeof entry.visible === "boolean" ? entry.visible : true,
          locked: typeof entry.locked === "boolean" ? entry.locked : false,
          ...(typeof entry.text === "string" ? { text: entry.text } : {}),
          ...(typeof entry.assetId === "string" && entry.assetId.trim()
            ? { assetId: entry.assetId }
            : {}),
          ...(typeof entry.imageSrc === "string" &&
          entry.imageSrc.trim() &&
          !entry.imageSrc.startsWith("blob:")
            ? { imageSrc: entry.imageSrc }
            : {}),
          ...(points ? { points } : {}),
          ...(isFiniteNumber(entry.strokeWidth) && entry.strokeWidth > 0
            ? { strokeWidth: entry.strokeWidth }
            : {}),
          name:
            typeof entry.name === "string" && entry.name.trim()
              ? entry.name
              : entry.id,
        });
      }
    } else {
      issues.push("Ignored non-array shapes.");
    }
  }

  const seenFlowIds = new Set<string>();
  const flows: StudioFlow[] = [];
  if (parsed.flows !== undefined) {
    if (Array.isArray(parsed.flows)) {
      for (const entry of parsed.flows) {
        if (
          !isPlainObject(entry) ||
          typeof entry.id !== "string" ||
          !entry.id.trim() ||
          typeof entry.fromId !== "string" ||
          !entry.fromId.trim() ||
          typeof entry.toId !== "string" ||
          !entry.toId.trim()
        ) {
          issues.push("Dropped malformed flow entry.");
          continue;
        }
        if (seenFlowIds.has(entry.id)) {
          issues.push(`Dropped duplicate flow id "${entry.id}".`);
          continue;
        }
        seenFlowIds.add(entry.id);
        flows.push({
          id: entry.id,
          fromId: entry.fromId,
          toId: entry.toId,
          ...(typeof entry.label === "string" ? { label: entry.label } : {}),
        });
      }
    } else {
      issues.push("Ignored non-array flows; using defaults.");
      flows.push(...fallbackFlows.map((f) => ({ ...f })));
    }
  } else {
    flows.push(...fallbackFlows.map((f) => ({ ...f })));
  }

  const seenPinIds = new Set<string>();
  const pins: ReviewPin[] = [];
  if (parsed.pins !== undefined) {
    if (Array.isArray(parsed.pins)) {
      for (const entry of parsed.pins) {
        if (
          !isPlainObject(entry) ||
          typeof entry.id !== "string" ||
          !entry.id.trim() ||
          typeof entry.artboardId !== "string" ||
          !entry.artboardId.trim() ||
          !isFiniteNumber(entry.rx) ||
          !isFiniteNumber(entry.ry)
        ) {
          issues.push("Dropped malformed review pin entry.");
          continue;
        }
        if (seenPinIds.has(entry.id)) {
          issues.push(`Dropped duplicate review pin id "${entry.id}".`);
          continue;
        }
        seenPinIds.add(entry.id);
        pins.push({
          id: entry.id,
          artboardId: entry.artboardId,
          rx: clamp(entry.rx, 0, 1),
          ry: clamp(entry.ry, 0, 1),
          note: typeof entry.note === "string" ? entry.note : "",
          resolved:
            typeof entry.resolved === "boolean" ? entry.resolved : false,
        });
      }
    } else {
      issues.push("Ignored non-array pins.");
    }
  }

  const doc: StudioDocument = {
    version: STUDIO_DOCUMENT_VERSION,
    nextIdSeq: isFiniteNumber(parsed.nextIdSeq) ? parsed.nextIdSeq : 1,
    artboardOverrides,
    mirrors,
    shapes,
    flows,
    pins,
  };
  doc.nextIdSeq = computeMinimumNextSeq(doc);

  return {
    status: issues.length > 0 ? "recovered" : "ok",
    doc: reconcileManifestIds(createStudioHistory(doc), manifest).present,
    recoveredIssues: issues,
  };
}

export function deserializeDocument(
  raw: string | null,
  fallbackFlows: StudioFlow[],
  normalizeEffect?: EffectPropsNormalizer,
): StudioDocument {
  return deserializeDocumentWithStatus(raw, fallbackFlows, normalizeEffect).doc;
}

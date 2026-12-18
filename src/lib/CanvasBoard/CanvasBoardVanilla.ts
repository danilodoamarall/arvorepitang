import { resolveOptions } from "../options";
import { createRectCache, notifyCameraChange } from "../rect-cache";

export interface CanvasBoardPoint {
  x: number;
  y: number;
}

export interface CanvasBoardCamera {
  x: number;
  y: number;
  zoom: number;
}

export interface CanvasBoardBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface CanvasBoardOptions {
  /** Initial horizontal pan offset in screen pixels. */
  initialX?: number;
  /** Initial vertical pan offset in screen pixels. */
  initialY?: number;
  /** Initial zoom factor (1 = 100%). */
  initialZoom?: number;
  /** Minimum zoom level allowed. */
  minZoom?: number;
  /** Maximum zoom level allowed. */
  maxZoom?: number;
  /** Spacing of the background dot grid in world pixels. */
  gridSize?: number;
  /** When true, primary mouse drag pans the viewport. */
  panMode?: boolean;
  /** Optional predicate returning true when wheel/Space interactions should pass through to inner content. */
  shouldIgnoreInteraction?: ((target: EventTarget | null) => boolean) | null;
  /** Called whenever camera x, y, or zoom changes. */
  onCameraChange?: ((camera: CanvasBoardCamera) => void) | null;
  /** Called whenever Space-to-pan temporary state changes. */
  onSpacePanChange?: ((active: boolean) => void) | null;
}

export interface CanvasBoardElements {
  viewport: HTMLElement;
  world: HTMLElement;
  grid?: HTMLElement | null;
}

export interface CanvasBoardPadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface CanvasBoardInstance {
  getCamera: () => CanvasBoardCamera;
  setCamera: (next: Partial<CanvasBoardCamera>) => void;
  zoomBy: (delta: number, anchor?: CanvasBoardPoint) => void;
  fitBounds: (
    bounds: CanvasBoardBounds,
    padding?: number | Partial<CanvasBoardPadding>,
  ) => void;
  focusRect: (
    rect: { x: number; y: number; width: number; height: number },
    padding?: number | Partial<CanvasBoardPadding>,
  ) => void;
  screenToWorld: (clientX: number, clientY: number) => CanvasBoardPoint;
  worldToScreen: (wx: number, wy: number) => CanvasBoardPoint;
  startPan: (clientX: number, clientY: number) => void;
  isSpacePanning: () => boolean;
  setOptions: (options: CanvasBoardOptions) => void;
  destroy: () => void;
}

const DEFAULTS: Required<CanvasBoardOptions> = {
  initialX: 80,
  initialY: 60,
  initialZoom: 0.75,
  minZoom: 0.08,
  maxZoom: 4,
  gridSize: 24,
  panMode: false,
  shouldIgnoreInteraction: null,
  onCameraChange: null,
  onSpacePanChange: null,
};

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    !!target.closest(
      'button, a[href], summary, [role="slider"], [role="combobox"], [role="button"], [role="menuitem"], [role="dialog"]',
    ) ||
    target.isContentEditable
  );
}

export function createCanvasBoard(
  elements: CanvasBoardElements,
  initialOptions: CanvasBoardOptions = {},
): CanvasBoardInstance {
  const { viewport, world, grid } = elements;
  let opts: Required<CanvasBoardOptions> = {
    ...DEFAULTS,
    ...resolveOptions(DEFAULTS, initialOptions),
  };

  let camera: CanvasBoardCamera = {
    x: opts.initialX,
    y: opts.initialY,
    zoom: clamp(opts.initialZoom, opts.minZoom, opts.maxZoom),
  };

  let spacePanning = false;
  let panDrag: {
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null = null;

  const rectCache = createRectCache(viewport);

  function clamp(value: number, min: number, max: number) {
    return Math.min(max, Math.max(min, value));
  }

  function applyTransform() {
    world.style.transform = `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})`;
    world.style.transformOrigin = "0 0";
    if (grid) {
      const size = opts.gridSize * camera.zoom;
      grid.style.backgroundSize = `${size}px ${size}px`;
      grid.style.backgroundPosition = `${camera.x}px ${camera.y}px`;
    }
    notifyCameraChange();
  }

  function emitCamera() {
    applyTransform();
    opts.onCameraChange?.({ ...camera });
  }

  function setCamera(next: Partial<CanvasBoardCamera>) {
    camera = {
      x: next.x ?? camera.x,
      y: next.y ?? camera.y,
      zoom: clamp(next.zoom ?? camera.zoom, opts.minZoom, opts.maxZoom),
    };
    emitCamera();
  }

  function screenToWorld(clientX: number, clientY: number): CanvasBoardPoint {
    const rect = rectCache.current;
    return {
      x: (clientX - rect.left - camera.x) / camera.zoom,
      y: (clientY - rect.top - camera.y) / camera.zoom,
    };
  }

  function worldToScreen(wx: number, wy: number): CanvasBoardPoint {
    const rect = rectCache.current;
    return {
      x: rect.left + camera.x + wx * camera.zoom,
      y: rect.top + camera.y + wy * camera.zoom,
    };
  }

  function zoomBy(delta: number, anchor?: CanvasBoardPoint) {
    const rect = rectCache.current;
    const sx = anchor ? anchor.x : rect.width / 2;
    const sy = anchor ? anchor.y : rect.height / 2;
    const nextZoom = clamp(camera.zoom + delta, opts.minZoom, opts.maxZoom);
    const wx = (sx - camera.x) / camera.zoom;
    const wy = (sy - camera.y) / camera.zoom;
    camera = {
      x: sx - wx * nextZoom,
      y: sy - wy * nextZoom,
      zoom: nextZoom,
    };
    emitCamera();
  }

  function resolvePadding(
    padding: number | Partial<CanvasBoardPadding>,
  ): CanvasBoardPadding {
    if (typeof padding === "number") {
      return { top: padding, right: padding, bottom: padding, left: padding };
    }
    return {
      top: padding.top ?? 96,
      right: padding.right ?? 96,
      bottom: padding.bottom ?? 96,
      left: padding.left ?? 96,
    };
  }

  function fitBounds(
    bounds: CanvasBoardBounds,
    padding: number | Partial<CanvasBoardPadding> = 96,
  ) {
    const rect = rectCache.current;
    const pad = resolvePadding(padding);
    const width = Math.max(bounds.maxX - bounds.minX, 1);
    const height = Math.max(bounds.maxY - bounds.minY, 1);
    const availW = Math.max(rect.width - pad.left - pad.right, 120);
    const availH = Math.max(rect.height - pad.top - pad.bottom, 120);
    const nextZoom = clamp(
      Math.min(availW / width, availH / height),
      opts.minZoom,
      opts.maxZoom,
    );
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cy = (bounds.minY + bounds.maxY) / 2;
    const centerScreenX = pad.left + availW / 2;
    const centerScreenY = pad.top + availH / 2;
    camera = {
      x: centerScreenX - cx * nextZoom,
      y: centerScreenY - cy * nextZoom,
      zoom: nextZoom,
    };
    emitCamera();
  }

  function focusRect(
    rect: { x: number; y: number; width: number; height: number },
    padding: number | Partial<CanvasBoardPadding> = 120,
  ) {
    fitBounds(
      {
        minX: rect.x,
        minY: rect.y,
        maxX: rect.x + rect.width,
        maxY: rect.y + rect.height,
      },
      padding,
    );
  }

  function startPan(clientX: number, clientY: number) {
    panDrag = {
      startX: clientX,
      startY: clientY,
      originX: camera.x,
      originY: camera.y,
    };
  }

  const onMouseDown = (e: MouseEvent) => {
    if (
      e.defaultPrevented ||
      (e.button === 0 && opts.shouldIgnoreInteraction?.(e.target))
    )
      return;
    if (e.button === 1 || (e.button === 0 && (opts.panMode || spacePanning))) {
      e.preventDefault();
      startPan(e.clientX, e.clientY);
    }
  };

  const onMouseMove = (e: MouseEvent) => {
    if (!panDrag) return;
    camera = {
      ...camera,
      x: panDrag.originX + (e.clientX - panDrag.startX),
      y: panDrag.originY + (e.clientY - panDrag.startY),
    };
    emitCamera();
  };

  const onMouseUp = () => {
    panDrag = null;
  };

  const onWheel = (e: WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey && opts.shouldIgnoreInteraction?.(e.target)) {
      return;
    }
    e.preventDefault();
    const rect = rectCache.current;
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    if (e.ctrlKey || e.metaKey) {
      const factor = Math.exp(-e.deltaY * 0.01);
      const nextZoom = clamp(camera.zoom * factor, opts.minZoom, opts.maxZoom);
      const wx = (sx - camera.x) / camera.zoom;
      const wy = (sy - camera.y) / camera.zoom;
      camera = {
        x: sx - wx * nextZoom,
        y: sy - wy * nextZoom,
        zoom: nextZoom,
      };
    } else {
      camera = {
        ...camera,
        x: camera.x - e.deltaX,
        y: camera.y - e.deltaY,
      };
    }
    emitCamera();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (
      e.defaultPrevented ||
      e.isComposing ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey ||
      isTypingTarget(e.target) ||
      opts.shouldIgnoreInteraction?.(e.target)
    ) {
      return;
    }
    if (e.code === "Space" && !spacePanning) {
      e.preventDefault();
      spacePanning = true;
      opts.onSpacePanChange?.(true);
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    if (e.code === "Space" && spacePanning) {
      spacePanning = false;
      opts.onSpacePanChange?.(false);
    }
  };

  const resetTransientGestures = () => {
    panDrag = null;
    if (spacePanning) {
      spacePanning = false;
      opts.onSpacePanChange?.(false);
    }
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === "hidden") {
      resetTransientGestures();
    }
  };

  applyTransform();
  viewport.addEventListener("mousedown", onMouseDown);
  viewport.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("mousemove", onMouseMove);
  window.addEventListener("mouseup", onMouseUp);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", resetTransientGestures);
  document.addEventListener("visibilitychange", onVisibilityChange);

  return {
    getCamera: () => ({ ...camera }),
    setCamera,
    zoomBy,
    fitBounds,
    focusRect,
    screenToWorld,
    worldToScreen,
    startPan,
    isSpacePanning: () => spacePanning,
    setOptions(next: CanvasBoardOptions) {
      opts = { ...opts, ...resolveOptions(DEFAULTS, next) };
      applyTransform();
    },
    destroy() {
      rectCache.destroy();
      viewport.removeEventListener("mousedown", onMouseDown);
      viewport.removeEventListener("wheel", onWheel);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", resetTransientGestures);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    },
  };
}

export const CAMERA_CHANGE_EVENT = "canvasui:camera";

export function notifyCameraChange(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(CAMERA_CHANGE_EVENT));
}

export interface LocalPointerPoint {
  x: number;
  y: number;
  width: number;
  height: number;
  scaleX: number;
  scaleY: number;
}

/**
 * Converts viewport client coordinates into an element's unscaled local CSS
 * pixel space, undoing any CSS transform scale (e.g. Canvas Studio zoom).
 * When no ancestor transform scale is applied, scaleX === scaleY === 1 and
 * coordinates match (clientX - rect.left, clientY - rect.top) exactly.
 */
export function clientToLocalPoint(
  rect: Pick<DOMRectReadOnly, "left" | "top" | "width" | "height">,
  localWidth: number,
  localHeight: number,
  clientX: number,
  clientY: number,
): LocalPointerPoint {
  const width = localWidth > 0 ? localWidth : rect.width;
  const height = localHeight > 0 ? localHeight : rect.height;
  const scaleX = rect.width > 0 && width > 0 ? rect.width / width : 1;
  const scaleY = rect.height > 0 && height > 0 ? rect.height / height : 1;
  return {
    x: (clientX - rect.left) / scaleX,
    y: (clientY - rect.top) / scaleY,
    width,
    height,
    scaleX,
    scaleY,
  };
}

export function getElementLocalSize(
  element: Element,
  fallbackRect?: Pick<DOMRectReadOnly, "width" | "height">,
): { width: number; height: number } {
  if (element instanceof HTMLElement) {
    const width = element.clientWidth || element.offsetWidth;
    const height = element.clientHeight || element.offsetHeight;
    if (width > 0 && height > 0) return { width, height };
  }
  return {
    width: fallbackRect?.width ?? 0,
    height: fallbackRect?.height ?? 0,
  };
}

export function createRectCache(element: Element) {
  let current = element.getBoundingClientRect();
  let dirty = false;

  const refresh = () => {
    current = element.getBoundingClientRect();
    dirty = false;
  };

  const markDirty = () => {
    dirty = true;
  };

  const settle = (event: Event) => {
    if (event.target instanceof Node && event.target.contains(element)) {
      refresh();
    }
  };

  const observer = new ResizeObserver(refresh);
  observer.observe(element);
  window.addEventListener("resize", refresh, { passive: true });
  window.addEventListener("scroll", refresh, {
    capture: true,
    passive: true,
  });
  window.addEventListener(CAMERA_CHANGE_EVENT, markDirty, { passive: true });
  document.addEventListener("animationend", settle, true);
  document.addEventListener("transitionend", settle, true);

  return {
    get current() {
      if (dirty) {
        current = element.getBoundingClientRect();
        dirty = false;
      }
      return current;
    },
    toLocal(clientX: number, clientY: number): LocalPointerPoint & { rect: DOMRect } {
      const rect = this.current;
      const local = getElementLocalSize(element, rect);
      return {
        ...clientToLocalPoint(rect, local.width, local.height, clientX, clientY),
        rect,
      };
    },
    invalidate: markDirty,
    destroy() {
      observer.disconnect();
      window.removeEventListener("resize", refresh);
      window.removeEventListener("scroll", refresh, true);
      window.removeEventListener(CAMERA_CHANGE_EVENT, markDirty);
      document.removeEventListener("animationend", settle, true);
      document.removeEventListener("transitionend", settle, true);
    },
  };
}

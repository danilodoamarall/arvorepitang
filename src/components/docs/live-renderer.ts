"use client";

import { useEffect, useRef, useSyncExternalStore, type RefObject } from "react";

import { useRenderer, type RendererId } from "@/components/docs/renderer";
import { isHtmlInCanvasBlocked } from "@/lib/html-in-canvas";
import { liveOptionsPatch } from "@/lib/live-options";
import { subscribeWebGPU, webGPUAvailable } from "@/lib/webgpu-status";

const serverUnavailable = () => false;
const subscribeCapture = () => () => {};

function captureSupported() {
  return (
    typeof HTMLCanvasElement !== "undefined" &&
    typeof CanvasRenderingContext2D !== "undefined" &&
    !isHtmlInCanvasBlocked() &&
    "requestPaint" in HTMLCanvasElement.prototype &&
    "drawElementImage" in CanvasRenderingContext2D.prototype
  );
}

function usePreviewRenderer(preferred: RendererId): RendererId {
  const available = useSyncExternalStore(
    subscribeWebGPU,
    webGPUAvailable,
    serverUnavailable,
  );
  return preferred === "webgpu" && available ? "webgpu" : "webgl";
}

export function useLiveRenderer(): RendererId {
  const [preferred] = useRenderer(true);
  return usePreviewRenderer(preferred);
}

export function useLiveRendererStatus() {
  const [preferred] = useRenderer(true);
  const renderer = usePreviewRenderer(preferred);
  const fallback = preferred !== renderer;
  const capture = useSyncExternalStore(
    subscribeCapture,
    captureSupported,
    serverUnavailable,
  );
  return {
    preferred,
    renderer,
    label: fallback ? "WebGL · fallback" : renderer === "webgpu" ? "WebGPU" : "WebGL",
    fallback,
    captureSupported: capture,
  };
}

type LiveInstance<T> = { setOptions: (options: T) => void };

/** Keep the screen mounted across preset changes and Undo/Redo. */
export function useLiveOptions<T extends object>(
  ref: RefObject<LiveInstance<T> | null>,
  options: T,
) {
  const first = useRef(options);
  const last = useRef<{ instance: LiveInstance<T>; options: T } | null>(null);
  useEffect(() => {
    const instance = ref.current;
    if (!instance) return;
    const previous = last.current?.instance === instance
      ? last.current.options
      : { ...first.current, ...last.current?.options };
    instance.setOptions(liveOptionsPatch(previous, options));
    last.current = { instance, options };
  });
}

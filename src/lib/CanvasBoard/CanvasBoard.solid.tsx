/** @jsxImportSource solid-js */

import {
  createEffect,
  onCleanup,
  onMount,
  splitProps,
  untrack,
  type JSX,
} from "solid-js";

import {
  createCanvasBoard,
  type CanvasBoardInstance,
  type CanvasBoardOptions,
} from "./CanvasBoardVanilla";

export interface CanvasBoardProps extends CanvasBoardOptions {
  children?: JSX.Element;
  overlay?: JSX.Element;
  class?: string;
  style?: JSX.CSSProperties;
  onReady?: (instance: CanvasBoardInstance | null) => void;
}

export function CanvasBoard(props: CanvasBoardProps) {
  const [local, options] = splitProps(props, [
    "children",
    "overlay",
    "class",
    "style",
    "onReady",
  ]);

  let viewportEl!: HTMLDivElement;
  let worldEl!: HTMLDivElement;
  let gridEl!: HTMLDivElement;
  let instance: CanvasBoardInstance | null = null;

  onMount(() => {
    const initialOptions = untrack(() => ({ ...options }));
    instance = createCanvasBoard(
      { viewport: viewportEl, world: worldEl, grid: gridEl },
      initialOptions,
    );
    local.onReady?.(instance);
    onCleanup(() => {
      instance?.destroy();
      instance = null;
      local.onReady?.(null);
    });
  });

  createEffect(() => {
    instance?.setOptions({ ...options });
  });

  return (
    <div
      class={local.class}
      style={{
        position: "relative",
        overflow: "hidden",
        "user-select": "none",
        ...local.style,
      }}
    >
      <div
        ref={gridEl}
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: "0",
          "pointer-events": "none",
          "background-image":
            "radial-gradient(color-mix(in oklab, var(--color-foreground, currentColor) 18%, transparent) 1px, transparent 1px)",
        }}
      />
      <div ref={viewportEl} style={{ position: "absolute", inset: "0" }}>
        <div ref={worldEl} style={{ position: "absolute", top: "0", left: "0" }}>
          {local.children}
        </div>
      </div>
      {local.overlay}
    </div>
  );
}

export type { CanvasBoardInstance, CanvasBoardOptions };

export default CanvasBoard;

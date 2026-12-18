/** @jsxImportSource preact */

import { useEffect, useRef, useState } from "preact/hooks";
import type { ComponentChildren, JSX } from "preact";

import {
  createCanvasBoard,
  type CanvasBoardInstance,
  type CanvasBoardOptions,
} from "./CanvasBoardVanilla";

export interface CanvasBoardProps extends CanvasBoardOptions {
  children?: ComponentChildren;
  overlay?: ComponentChildren;
  className?: string;
  style?: JSX.CSSProperties;
  onReady?: (instance: CanvasBoardInstance | null) => void;
}

export function CanvasBoard({
  children,
  overlay,
  className,
  style,
  onReady,
  ...options
}: CanvasBoardProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<CanvasBoardInstance | null>(null);
  const onReadyRef = useRef(onReady);
  const [initialOptions] = useState(options);

  useEffect(() => {
    onReadyRef.current = onReady;
  });

  useEffect(() => {
    const viewport = viewportRef.current;
    const world = worldRef.current;
    if (!viewport || !world) return;
    const board = createCanvasBoard(
      { viewport, world, grid: gridRef.current },
      initialOptions,
    );
    instanceRef.current = board;
    onReadyRef.current?.(board);
    return () => {
      board.destroy();
      instanceRef.current = null;
      onReadyRef.current?.(null);
    };
  }, [initialOptions]);

  useEffect(() => {
    instanceRef.current?.setOptions(options);
  });

  return (
    <div
      className={className}
      style={{
        position: "relative",
        overflow: "hidden",
        userSelect: "none",
        ...style,
      }}
    >
      <div
        ref={gridRef}
        aria-hidden
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          backgroundImage:
            "radial-gradient(color-mix(in oklab, var(--color-foreground, currentColor) 18%, transparent) 1px, transparent 1px)",
        }}
      />
      <div ref={viewportRef} style={{ position: "absolute", inset: 0 }}>
        <div ref={worldRef} style={{ position: "absolute", top: 0, left: 0 }}>
          {children}
        </div>
      </div>
      {overlay}
    </div>
  );
}

export type { CanvasBoardInstance, CanvasBoardOptions };

export default CanvasBoard;

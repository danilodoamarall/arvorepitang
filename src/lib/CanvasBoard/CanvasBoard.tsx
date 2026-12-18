"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import {
  createCanvasBoard,
  type CanvasBoardBounds,
  type CanvasBoardCamera,
  type CanvasBoardInstance,
  type CanvasBoardOptions,
  type CanvasBoardPadding,
  type CanvasBoardPoint,
} from "./CanvasBoardVanilla";

export interface CanvasBoardProps extends CanvasBoardOptions {
  children?: ReactNode;
  overlay?: ReactNode;
  className?: string;
  viewportClassName?: string;
  style?: React.CSSProperties;
  onReady?: (instance: CanvasBoardInstance | null) => void;
  onViewportMouseDown?: React.MouseEventHandler<HTMLDivElement>;
}

export function CanvasBoard({
  children,
  overlay,
  className,
  viewportClassName,
  style,
  onReady,
  onViewportMouseDown,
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
      <div
        ref={viewportRef}
        className={viewportClassName}
        onMouseDown={onViewportMouseDown}
        style={{ position: "absolute", inset: 0 }}
      >
        <div
          ref={worldRef}
          style={{ position: "absolute", top: 0, left: 0 }}
        >
          {children}
        </div>
      </div>
      {overlay}
    </div>
  );
}

export type {
  CanvasBoardBounds,
  CanvasBoardCamera,
  CanvasBoardInstance,
  CanvasBoardOptions,
  CanvasBoardPadding,
  CanvasBoardPoint,
};

export default CanvasBoard;

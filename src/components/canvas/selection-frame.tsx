"use client";

import type { ResizeHandle } from "./studio-document";

const HANDLE_CURSORS: Record<ResizeHandle, string> = {
  nw: "nwse-resize",
  n: "ns-resize",
  ne: "nesw-resize",
  w: "ew-resize",
  e: "ew-resize",
  sw: "nesw-resize",
  s: "ns-resize",
  se: "nwse-resize",
};

export function SelectionFrame({
  width,
  height,
  zoom,
  locked = false,
  accent = "blue",
  onResizeStart,
}: {
  width: number;
  height: number;
  zoom: number;
  locked?: boolean;
  accent?: "blue" | "emerald";
  onResizeStart?: (handle: ResizeHandle, e: React.MouseEvent) => void;
}) {
  const handleSize = 8 / zoom;
  const stroke = 1.5 / zoom;
  const ringInset = -stroke;
  const borderColor =
    accent === "emerald" ? "rgb(16 185 129)" : "rgb(59 130 246)";

  const handles: { id: ResizeHandle; left: number; top: number }[] = [
    { id: "nw", left: 0, top: 0 },
    { id: "n", left: width / 2, top: 0 },
    { id: "ne", left: width, top: 0 },
    { id: "w", left: 0, top: height / 2 },
    { id: "e", left: width, top: height / 2 },
    { id: "sw", left: 0, top: height },
    { id: "s", left: width / 2, top: height },
    { id: "se", left: width, top: height },
  ];

  return (
    <>
      <div
        className="pointer-events-none absolute"
        style={{
          inset: ringInset,
          border: `${stroke}px solid ${borderColor}`,
        }}
      />
      {!locked
        ? handles.map((p) => (
            <div
              key={p.id}
              data-resize-handle={p.id}
              onMouseDown={(e) => {
                if (!onResizeStart) return;
                e.stopPropagation();
                onResizeStart(p.id, e);
              }}
              className="absolute"
              style={{
                left: p.left - handleSize / 2,
                top: p.top - handleSize / 2,
                width: handleSize,
                height: handleSize,
                backgroundColor: borderColor,
                border: `${stroke}px solid white`,
                cursor: onResizeStart ? HANDLE_CURSORS[p.id] : "default",
              }}
            />
          ))
        : null}
    </>
  );
}

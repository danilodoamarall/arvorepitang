"use client";

import type { DevicePreset } from "./studio-document";

export function ArtboardQaOverlay({
  device,
  showGrid,
  showXray,
}: {
  device: DevicePreset;
  showGrid: boolean;
  showXray: boolean;
}) {
  if (!showGrid && !showXray) return null;
  const cols = device === "mobile" ? 4 : device === "card" ? 6 : 12;

  return (
    <>
      {showGrid ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
        >
          {/* 8px baseline rhythm */}
          <div
            className="absolute inset-0 opacity-35"
            style={{
              backgroundImage:
                "linear-gradient(to bottom, rgba(59, 130, 246, 0.16) 1px, transparent 1px)",
              backgroundSize: "100% 8px",
            }}
          />
          {/* Column grid */}
          <div
            className="grid size-full gap-3 px-4"
            style={{
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: cols }, (_, i) => (
              <div
                key={i}
                className="h-full border-x border-rose-500/15 bg-rose-500/[0.05]"
              />
            ))}
          </div>
        </div>
      ) : null}
    </>
  );
}

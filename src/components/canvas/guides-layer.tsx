"use client";

import type { DistanceGuide, SnapGuide } from "./studio-document";

export function GuidesLayer({
  guides,
  distances,
  zoom,
}: {
  guides: readonly SnapGuide[];
  distances: readonly DistanceGuide[];
  zoom: number;
}) {
  if (guides.length === 0 && distances.length === 0) return null;
  const stroke = 1.25 / Math.max(zoom, 0.25);
  const badgeScale = Math.min(1.8, Math.max(0.85, 1 / zoom));

  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute top-0 left-0 z-30 overflow-visible"
      width={1}
      height={1}
    >
      {guides.map((guide, index) =>
        guide.axis === "x" ? (
          <line
            key={`gx-${index}`}
            x1={guide.position}
            y1={guide.start}
            x2={guide.position}
            y2={guide.end}
            stroke="rgb(236 72 153)"
            strokeWidth={stroke}
            strokeDasharray={`${4 / zoom} ${3 / zoom}`}
          />
        ) : (
          <line
            key={`gy-${index}`}
            x1={guide.start}
            y1={guide.position}
            x2={guide.end}
            y2={guide.position}
            stroke="rgb(236 72 153)"
            strokeWidth={stroke}
            strokeDasharray={`${4 / zoom} ${3 / zoom}`}
          />
        ),
      )}

      {distances.map((dist, index) => {
        const midX = (dist.from + dist.to) / 2;
        return (
          <g key={`dist-${index}`}>
            <line
              x1={dist.from}
              y1={dist.cross}
              x2={dist.to}
              y2={dist.cross}
              stroke="rgb(236 72 153)"
              strokeWidth={stroke}
            />
            <g transform={`translate(${midX}, ${dist.cross}) scale(${badgeScale})`}>
              <rect
                x={-22}
                y={-10}
                width={44}
                height={20}
                rx={6}
                fill="rgb(236 72 153)"
              />
              <text
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={10}
                fontWeight={600}
                fill="#ffffff"
                style={{ fontFamily: "var(--font-mono)" }}
              >
                {dist.pixels}px
              </text>
            </g>
          </g>
        );
      })}
    </svg>
  );
}

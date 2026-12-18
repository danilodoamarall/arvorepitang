"use client";

import type { CanvasArtboardDefinition } from "@/canvas-screens/types";

import type { ResolvedCanvasNode, StudioFlow } from "./studio-document";

export function PrototypeLayer({
  nodes,
  flows,
  selectedId,
  emphasize,
  onSelectTarget,
}: {
  nodes: readonly ResolvedCanvasNode<CanvasArtboardDefinition>[];
  flows: readonly StudioFlow[];
  selectedId: string | null;
  emphasize: boolean;
  onSelectTarget: (targetId: string) => void;
}) {
  if (flows.length === 0) return null;

  const byId = new Map(nodes.map((node) => [node.id, node]));

  const edges = flows
    .map((flow) => {
      const from = byId.get(flow.fromId);
      const to = byId.get(flow.toId);
      if (!from || !to || !from.visible || !to.visible) return null;

      const fromRight = from.x + from.width;
      const fromCenterY = from.y + from.height / 2;
      const toLeft = to.x;
      const toCenterY = to.y + to.height / 2;

      const startX = fromRight <= toLeft ? fromRight : from.x;
      const endX = fromRight <= toLeft ? toLeft : to.x + to.width;
      const dx = Math.max(80, Math.abs(endX - startX) * 0.45);
      const dir = endX >= startX ? 1 : -1;

      const d = `M ${startX} ${fromCenterY} C ${startX + dx * dir} ${fromCenterY}, ${endX - dx * dir} ${toCenterY}, ${endX} ${toCenterY}`;
      const midX = (startX + endX) / 2;
      const midY = (fromCenterY + toCenterY) / 2;
      const active =
        emphasize || selectedId === flow.fromId || selectedId === flow.toId;

      return { flow, d, startX, fromCenterY, midX, midY, active };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  if (edges.length === 0) return null;

  return (
    <svg
      aria-label="Prototype flows"
      className="pointer-events-none absolute top-0 left-0 overflow-visible"
      width={1}
      height={1}
    >
      <defs>
        <marker
          id="canvas-flow-arrow"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="rgb(59 130 246)" />
        </marker>
        <marker
          id="canvas-flow-arrow-muted"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="rgba(115, 115, 115, 0.55)" />
        </marker>
      </defs>

      {edges.map(({ flow, d, startX, fromCenterY, midX, midY, active }) => (
        <g key={flow.id}>
          <path
            d={d}
            fill="none"
            stroke={active ? "rgb(59 130 246)" : "rgba(115, 115, 115, 0.45)"}
            strokeWidth={active ? 2.5 : 1.75}
            strokeDasharray={emphasize ? undefined : "6 6"}
            markerEnd={
              active
                ? "url(#canvas-flow-arrow)"
                : "url(#canvas-flow-arrow-muted)"
            }
          />
          <circle
            cx={startX}
            cy={fromCenterY}
            r={4.5}
            fill={active ? "rgb(59 130 246)" : "rgba(115, 115, 115, 0.55)"}
          />
          {flow.label ? (
            <g
              transform={`translate(${midX}, ${midY})`}
              className="pointer-events-auto cursor-pointer"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onSelectTarget(flow.toId);
              }}
            >
              <rect
                x={-Math.max(44, flow.label.length * 4.2)}
                y={-12}
                width={Math.max(88, flow.label.length * 8.4)}
                height={24}
                rx={12}
                fill={active ? "rgb(59 130 246)" : "var(--background)"}
                stroke={active ? "rgb(59 130 246)" : "var(--border)"}
                strokeWidth={1.25}
              />
              <text
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={11}
                fontWeight={500}
                fill={active ? "#ffffff" : "var(--foreground)"}
              >
                {flow.label}
              </text>
            </g>
          ) : null}
        </g>
      ))}
    </svg>
  );
}

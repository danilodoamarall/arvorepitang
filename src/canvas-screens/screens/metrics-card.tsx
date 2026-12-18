"use client";

import { useState } from "react";

const RANGES = {
  "7D": {
    total: "128.4k",
    delta: "+14.2%",
    bars: [42, 58, 51, 76, 68, 92, 84],
    labels: ["M", "T", "W", "T", "F", "S", "S"],
  },
  "30D": {
    total: "492.1k",
    delta: "+28.6%",
    bars: [36, 48, 62, 55, 74, 88, 96],
    labels: ["W1", "W2", "W3", "W4", "W5", "W6", "W7"],
  },
  "90D": {
    total: "1.42M",
    delta: "+61.0%",
    bars: [28, 39, 52, 64, 71, 85, 100],
    labels: ["M1", "M2", "M3", "M4", "M5", "M6", "M7"],
  },
} as const;

type RangeKey = keyof typeof RANGES;

export function MetricsCardScreen() {
  const [range, setRange] = useState<RangeKey>("7D");
  const current = RANGES[range];

  return (
    <div
      data-canvas-screen
      className="flex size-full flex-col justify-between bg-background p-6 text-foreground"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="font-mono text-[10px] tracking-[0.15em] text-muted-foreground uppercase">
            Render Throughput
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-medium tracking-tight tabular-nums">
              {current.total}
            </span>
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
              {current.delta}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-0.5 rounded-lg border border-border bg-muted/50 p-0.5">
          {(Object.keys(RANGES) as RangeKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setRange(key)}
              className={
                range === key
                  ? "cursor-pointer rounded-md bg-background px-2 py-1 font-mono text-[10px] font-medium text-foreground shadow-xs"
                  : "cursor-pointer rounded-md px-2 py-1 font-mono text-[10px] text-muted-foreground hover:text-foreground"
              }
            >
              {key}
            </button>
          ))}
        </div>
      </div>

      <div className="my-5 flex h-40 items-end gap-2.5">
        {current.bars.map((pct, index) => (
          <div
            key={`${range}-${index}`}
            className="flex flex-1 flex-col items-center gap-2"
          >
            <div className="flex h-32 w-full items-end rounded-md bg-muted/40 p-1">
              <div
                className="w-full rounded-sm bg-foreground transition-[height] duration-300 ease-out"
                style={{ height: `${pct}%` }}
              />
            </div>
            <span className="font-mono text-[10px] text-muted-foreground">
              {current.labels[index]}
            </span>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between border-t border-border pt-3 text-[11px] text-muted-foreground">
        <span>WebGL2 / WebGPU pipeline</span>
        <span className="font-mono tabular-nums">p99 4.2ms</span>
      </div>
    </div>
  );
}

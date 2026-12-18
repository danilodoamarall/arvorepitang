"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

import { ArrowRight, Sparkles } from "@/components/icons";

const ChromeObject = dynamic(
  () =>
    import("@/components/docs/live/ChromeObject").then((m) => m.ChromeObject),
  {
    ssr: false,
    loading: () => (
      <div className="flex size-full items-center justify-center rounded-2xl bg-muted/40 font-mono text-[11px] text-muted-foreground">
        Initializing 3D chrome...
      </div>
    ),
  },
);

const TINTS = [
  { label: "Silver", value: "" },
  { label: "Champagne", value: "#e8c37a" },
  { label: "Cobalt", value: "#60a5fa" },
] as const;

export function HeroStudioScreen() {
  const [tint, setTint] = useState<string>("");

  return (
    <div
      data-canvas-screen
      className="flex size-full flex-col overflow-y-auto bg-background text-foreground"
    >
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4 @md:px-7">
        <div className="flex items-center gap-2">
          <span className="inline-flex size-6 items-center justify-center rounded-md bg-foreground text-[11px] font-semibold text-background">
            C
          </span>
          <span className="text-sm font-medium tracking-tight">
            Studio Surface
          </span>
        </div>
        <nav className="hidden items-center gap-5 text-xs text-muted-foreground @md:flex">
          <span>Primitives</span>
          <span>Shaders</span>
          <span>Pricing</span>
        </nav>
        <span className="rounded-full bg-foreground px-3 py-1.5 text-xs font-medium text-background @md:px-3.5">
          Start building
        </span>
      </header>

      <div className="grid flex-1 grid-cols-1 items-center gap-6 px-5 py-6 @lg:grid-cols-[1.1fr_1fr] @lg:gap-8 @lg:px-9 @lg:py-8">
        <div className="flex flex-col items-start">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 py-1 font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
            <Sparkles className="size-3" />
            WebGL + WebGPU Ready
          </span>

          <h1 className="mt-4 text-[28px] leading-[1.06] font-medium tracking-tighter text-balance @md:mt-5 @md:text-[36px] @lg:text-[42px]">
            Design interfaces with live GPU physics.
          </h1>

          <p className="mt-3 max-w-md text-xs leading-relaxed text-muted-foreground @md:mt-4 @md:text-sm">
            Compose real interactive screens on an infinite canvas, test live
            shaders, and export to React, Vue, Svelte, Solid, Preact, or
            Vanilla.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-2.5 @md:mt-6 @md:gap-3">
            <button
              type="button"
              className="pressable inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-foreground px-4 text-xs font-medium text-background transition-opacity hover:opacity-85"
            >
              Get started
              <ArrowRight className="size-3.5" />
            </button>
            <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/40 p-1">
              {TINTS.map((option) => (
                <button
                  key={option.label}
                  type="button"
                  onClick={() => setTint(option.value)}
                  className={
                    tint === option.value
                      ? "cursor-pointer rounded-md bg-background px-2.5 py-1 text-[11px] font-medium text-foreground shadow-xs"
                      : "cursor-pointer rounded-md px-2.5 py-1 text-[11px] text-muted-foreground hover:text-foreground"
                  }
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 grid w-full max-w-md grid-cols-3 gap-3 border-t border-border pt-4 @md:mt-8 @md:pt-5">
            <div>
              <div className="font-mono text-base font-medium tabular-nums @md:text-lg">
                40
              </div>
              <div className="text-[11px] text-muted-foreground">
                GPU effects
              </div>
            </div>
            <div>
              <div className="font-mono text-base font-medium tabular-nums @md:text-lg">
                6
              </div>
              <div className="text-[11px] text-muted-foreground">
                Frameworks
              </div>
            </div>
            <div>
              <div className="font-mono text-base font-medium tabular-nums @md:text-lg">
                60fps
              </div>
              <div className="text-[11px] text-muted-foreground">
                Live DOM sync
              </div>
            </div>
          </div>
        </div>

        <div className="relative min-h-[240px] flex-1 overflow-hidden rounded-2xl border border-border bg-muted/30 @lg:h-full @lg:min-h-[380px]">
          <ChromeObject
            src="/logo-icon.svg"
            tint={tint}
            roughness={0.08}
            dispersion={0.35}
            scale={2.7}
            autoRotate
            autoRotateSpeed={1.6}
            className="size-full"
          />
          <div className="pointer-events-none absolute right-3 bottom-3 rounded-md border border-border bg-background/80 px-2 py-1 font-mono text-[10px] text-muted-foreground backdrop-blur">
            ChromeObject · drag to orbit
          </div>
        </div>
      </div>
    </div>
  );
}

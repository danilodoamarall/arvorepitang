import type { ComponentType } from "react";

export type DevicePreset = "desktop" | "tablet" | "mobile" | "card";

export type CanvasFrameworkId =
  | "react"
  | "vue"
  | "svelte"
  | "solid"
  | "preact"
  | "vanilla";

export const DEVICE_PRESETS: Record<
  DevicePreset,
  { label: string; width: number; height: number }
> = {
  desktop: { label: "Desktop", width: 1280, height: 800 },
  tablet: { label: "Tablet", width: 768, height: 960 },
  mobile: { label: "Mobile", width: 390, height: 780 },
  card: { label: "Card", width: 480, height: 420 },
};

export interface CanvasArtboardEffect {
  slug: string;
  props?: Record<string, unknown>;
}

export interface CanvasArtboardDefinition {
  id: string;
  name: string;
  description?: string;
  device: DevicePreset;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Optional initial theme override for screens designed dark-first or light-first. */
  defaultTheme?: "inherit" | "light" | "dark";
  /** Optional Canvas UI wrap effect applied over the entire artboard. */
  effect?: CanvasArtboardEffect;
  /** Canvas UI component slugs used inside the screen (for Inspect install commands). */
  usesEffects?: string[];
  /** Live React component rendered inside the artboard frame. */
  Component: ComponentType;
  devlSlug?: string;
  /** Optional per-framework snippets surfaced in the Inspect tab. */
  snippets?: Partial<Record<CanvasFrameworkId, string>>;
}

export interface CanvasFlowConnection {
  id: string;
  fromId: string;
  toId: string;
  label?: string;
}

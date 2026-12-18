"use client";

import dynamic from "next/dynamic";
import type { ComponentType, ReactNode } from "react";

type WrapEffectProps = {
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
  [key: string]: unknown;
};

type WrapEffectComponent = ComponentType<WrapEffectProps>;

export interface CanvasWrapEffectMeta {
  slug: string;
  label: string;
  base: string;
}

export const CANVAS_WRAP_EFFECTS: readonly CanvasWrapEffectMeta[] = [
  { slug: "liquid", label: "Liquid", base: "Liquid" },
  { slug: "glass", label: "Glass", base: "Glass" },
  { slug: "blaze", label: "Blaze", base: "Blaze" },
  { slug: "force-field", label: "Force Field", base: "ForceField" },
  { slug: "asciify", label: "Asciify", base: "Asciify" },
  { slug: "canvas", label: "Canvas Surface", base: "Canvas" },
  { slug: "cloth", label: "Cloth", base: "Cloth" },
  { slug: "clouds", label: "Clouds", base: "Clouds" },
  { slug: "frost", label: "Frost", base: "Frost" },
  { slug: "shatter", label: "Shatter", base: "Shatter" },
  { slug: "ripple", label: "Ripple", base: "Ripple" },
  { slug: "glitch", label: "Glitch", base: "Glitch" },
  { slug: "vhs", label: "VHS", base: "VHS" },
  { slug: "bubble", label: "Bubble", base: "Bubble" },
  { slug: "displacement", label: "Displacement", base: "Displacement" },
  { slug: "droplets", label: "Droplets", base: "Droplets" },
  { slug: "grid", label: "Grid", base: "Grid" },
  { slug: "hex-float", label: "Hex Float", base: "HexFloat" },
  { slug: "magnify", label: "Magnify", base: "Magnify" },
  { slug: "retro-dither", label: "Retro Dither", base: "RetroDither" },
  { slug: "glyph-rain", label: "Glyph Rain", base: "GlyphRain" },
  { slug: "decrypt-reveal", label: "Decrypt Reveal", base: "DecryptReveal" },
  { slug: "particle-reveal", label: "Particle Reveal", base: "ParticleReveal" },
  { slug: "heatmap-reveal", label: "Heatmap Reveal", base: "HeatmapReveal" },
] as const;

const loadWrap = (loader: () => Promise<unknown>): WrapEffectComponent =>
  dynamic(
    () => loader() as Promise<WrapEffectComponent>,
    {
      ssr: false,
      loading: () => null,
    },
  );

const WRAP_LOADERS: Record<string, WrapEffectComponent> = {
  liquid: loadWrap(() =>
    import("@/components/docs/live/Liquid").then((m) => m.Liquid),
  ),
  glass: loadWrap(() =>
    import("@/components/docs/live/Glass").then((m) => m.Glass),
  ),
  blaze: loadWrap(() =>
    import("@/components/docs/live/Blaze").then((m) => m.Blaze),
  ),
  "force-field": loadWrap(() =>
    import("@/components/docs/live/ForceField").then((m) => m.ForceField),
  ),
  asciify: loadWrap(() =>
    import("@/components/docs/live/Asciify").then((m) => m.Asciify),
  ),
  canvas: loadWrap(() =>
    import("@/components/docs/live/Canvas").then((m) => m.Canvas),
  ),
  cloth: loadWrap(() =>
    import("@/components/docs/live/Cloth").then((m) => m.Cloth),
  ),
  clouds: loadWrap(() =>
    import("@/components/docs/live/Clouds").then((m) => m.Clouds),
  ),
  frost: loadWrap(() =>
    import("@/components/docs/live/Frost").then((m) => m.Frost),
  ),
  shatter: loadWrap(() =>
    import("@/components/docs/live/Shatter").then((m) => m.Shatter),
  ),
  ripple: loadWrap(() =>
    import("@/components/docs/live/Ripple").then((m) => m.Ripple),
  ),
  glitch: loadWrap(() =>
    import("@/components/docs/live/Glitch").then((m) => m.Glitch),
  ),
  vhs: loadWrap(() => import("@/components/docs/live/VHS").then((m) => m.VHS)),
  bubble: loadWrap(() =>
    import("@/components/docs/live/Bubble").then((m) => m.Bubble),
  ),
  displacement: loadWrap(() =>
    import("@/components/docs/live/Displacement").then((m) => m.Displacement),
  ),
  droplets: loadWrap(() =>
    import("@/components/docs/live/Droplets").then((m) => m.Droplets),
  ),
  grid: loadWrap(() =>
    import("@/components/docs/live/Grid").then((m) => m.Grid),
  ),
  "hex-float": loadWrap(() =>
    import("@/components/docs/live/HexFloat").then((m) => m.HexFloat),
  ),
  magnify: loadWrap(() =>
    import("@/components/docs/live/Magnify").then((m) => m.Magnify),
  ),
  "retro-dither": loadWrap(() =>
    import("@/components/docs/live/RetroDither").then((m) => m.RetroDither),
  ),
  "glyph-rain": loadWrap(() =>
    import("@/components/docs/live/GlyphRain").then((m) => m.GlyphRain),
  ),
  "decrypt-reveal": loadWrap(() =>
    import("@/components/docs/live/DecryptReveal").then((m) => m.DecryptReveal),
  ),
  "particle-reveal": loadWrap(() =>
    import("@/components/docs/live/ParticleReveal").then(
      (m) => m.ParticleReveal,
    ),
  ),
  "heatmap-reveal": loadWrap(() =>
    import("@/components/docs/live/HeatmapReveal").then((m) => m.HeatmapReveal),
  ),
};

export function getWrapEffectMeta(slug?: string | null) {
  if (!slug) return null;
  return CANVAS_WRAP_EFFECTS.find((entry) => entry.slug === slug) ?? null;
}

export function ArtboardEffectWrapper({
  effectSlug,
  effectProps,
  children,
}: {
  effectSlug?: string;
  effectProps?: Record<string, unknown>;
  children: ReactNode;
}) {
  if (!effectSlug || !Object.hasOwn(WRAP_LOADERS, effectSlug)) return <>{children}</>;
  const Effect = WRAP_LOADERS[effectSlug];
  if (!Effect) return <>{children}</>;
  return (
    <Effect className="size-full" {...effectProps}>
      {children}
    </Effect>
  );
}

import type { CloudsOptions } from "../lib/Clouds/CloudsVanilla";
import type { FrostOptions } from "../lib/Frost/FrostVanilla";
import type { GlassOptions } from "../lib/Glass/GlassVanilla";
import type { GlitchOptions } from "../lib/Glitch/GlitchVanilla";
import type { LiquidOptions } from "../lib/Liquid/LiquidVanilla";
import type { RippleOptions } from "../lib/Ripple/RippleVanilla";
import type { ShatterOptions } from "../lib/Shatter/ShatterVanilla";
import type { VHSOptions } from "../lib/VHS/VHSVanilla";

type KeysMatching<T, V> = {
  [K in keyof T]-?: NonNullable<T[K]> extends V ? K : never;
}[keyof T] &
  string;

export type EffectParamDef<K extends string = string> =
  | {
      kind: "scrub";
      key: K;
      label: string;
      defaultValue: number;
      min: number;
      max: number;
      step: number;
      decimals: number;
    }
  | {
      kind: "toggle";
      key: K;
      label: string;
      defaultValue: boolean;
    }
  | {
      kind: "choice";
      key: K;
      label: string;
      defaultValue: string;
      options: readonly { id: string; label: string }[];
    };

type TypedEffectParamDef<TOptions> =
  | {
      kind: "scrub";
      key: KeysMatching<TOptions, number>;
      label: string;
      defaultValue: number;
      min: number;
      max: number;
      step: number;
      decimals: number;
    }
  | {
      kind: "toggle";
      key: KeysMatching<TOptions, boolean>;
      label: string;
      defaultValue: boolean;
    }
  | {
      kind: "choice";
      key: KeysMatching<TOptions, string>;
      label: string;
      defaultValue: string;
      options: readonly { id: string; label: string }[];
    };

export interface EffectPresetDef<
  TValues extends object = Record<string, unknown>,
> {
  id: string;
  label: string;
  values: Partial<TValues>;
}

export interface EffectTuningSchema {
  params: readonly EffectParamDef[];
  presets?: readonly EffectPresetDef[];
}

function defineEffectSchema<TOptions extends object>(schema: {
  params: readonly TypedEffectParamDef<TOptions>[];
  presets?: readonly EffectPresetDef<TOptions>[];
}): EffectTuningSchema {
  return schema;
}

export const EFFECT_TUNING_SCHEMAS: Record<string, EffectTuningSchema> = {
  liquid: defineEffectSchema<LiquidOptions>({
    params: [
      { kind: "toggle", key: "rainbow", label: "Rainbow trail", defaultValue: false },
      { kind: "scrub", key: "intensity", label: "Color strength", defaultValue: 2, min: 0, max: 8, step: 0.1, decimals: 1 },
      { kind: "scrub", key: "distortion", label: "Distortion", defaultValue: 0.4, min: 0, max: 2, step: 0.05, decimals: 2 },
      { kind: "scrub", key: "curl", label: "Swirl", defaultValue: 1.9, min: 0, max: 10, step: 0.1, decimals: 1 },
      { kind: "scrub", key: "radius", label: "Brush size", defaultValue: 0.3, min: 0.05, max: 1.5, step: 0.05, decimals: 2 },
      { kind: "scrub", key: "densityDissipation", label: "Trail length", defaultValue: 0.96, min: 0.85, max: 1, step: 0.005, decimals: 3 },
    ],
    presets: [
      { id: "default", label: "Default", values: {} },
      { id: "rainbow", label: "Rainbow", values: { rainbow: true, intensity: 2.5, curl: 3 } },
      { id: "clear", label: "Clear glass", values: { intensity: 0, distortion: 1.2, curl: 3.5, radius: 0.45 } },
    ],
  }),
  glass: defineEffectSchema<GlassOptions>({
    params: [
      {
        kind: "choice",
        key: "shape",
        label: "Shape",
        defaultValue: "circle",
        options: [
          { id: "circle", label: "Circle" },
          { id: "square", label: "Square" },
          { id: "rectangle", label: "Pill" },
        ],
      },
      { kind: "scrub", key: "size", label: "Lens size (px)", defaultValue: 120, min: 40, max: 280, step: 4, decimals: 0 },
      { kind: "scrub", key: "zoom", label: "Target zoom", defaultValue: 1.5, min: 1, max: 3, step: 0.05, decimals: 2 },
      { kind: "scrub", key: "ior", label: "Refraction", defaultValue: 1.5, min: 1.05, max: 2, step: 0.01, decimals: 2 },
      { kind: "scrub", key: "aberration", label: "Color split", defaultValue: 1, min: 0, max: 3, step: 0.05, decimals: 2 },
      { kind: "scrub", key: "blur", label: "Frost", defaultValue: 0, min: 0, max: 4, step: 0.1, decimals: 1 },
    ],
    presets: [
      { id: "default", label: "Default", values: {} },
      { id: "crystal", label: "Crystal ball", values: { shape: "circle", size: 140, zoom: 2.2, ior: 1.8 } },
      { id: "pill", label: "Frosted pill", values: { shape: "rectangle", size: 68, blur: 1.6 } },
      { id: "loupe", label: "Loupe", values: { shape: "circle", size: 76, zoom: 2.6, aberration: 0.4 } },
    ],
  }),
  vhs: defineEffectSchema<VHSOptions>({
    params: [
      { kind: "scrub", key: "wave", label: "Tape wave", defaultValue: 1, min: 0, max: 3, step: 0.05, decimals: 2 },
      { kind: "scrub", key: "grain", label: "Grain", defaultValue: 0.1, min: 0, max: 1, step: 0.02, decimals: 2 },
      { kind: "scrub", key: "aberration", label: "Chroma bleed (px)", defaultValue: 2, min: 0, max: 8, step: 0.2, decimals: 1 },
      { kind: "scrub", key: "scanlines", label: "Scanlines", defaultValue: 0.1, min: 0, max: 1, step: 0.05, decimals: 2 },
      { kind: "scrub", key: "speed", label: "Tape speed", defaultValue: 0.5, min: 0, max: 2, step: 0.05, decimals: 2 },
    ],
    presets: [
      { id: "default", label: "Default", values: {} },
      { id: "worn", label: "Worn tape", values: { wave: 1.8, grain: 0.35, aberration: 4, scanlines: 0.3 } },
      { id: "clean", label: "Clean broadcast", values: { wave: 0.35, grain: 0.05, aberration: 1, scanlines: 0.08 } },
    ],
  }),
  frost: defineEffectSchema<FrostOptions>({
    params: [
      { kind: "scrub", key: "haze", label: "Ice haze", defaultValue: 0.5, min: 0, max: 1, step: 0.05, decimals: 2 },
      { kind: "scrub", key: "meltRadius", label: "Melt radius", defaultValue: 0.25, min: 0.05, max: 0.8, step: 0.02, decimals: 2 },
      { kind: "scrub", key: "frost", label: "Base frost", defaultValue: 0.05, min: 0, max: 1, step: 0.05, decimals: 2 },
      { kind: "scrub", key: "strength", label: "Coverage", defaultValue: 0.7, min: 0, max: 2, step: 0.05, decimals: 2 },
      { kind: "scrub", key: "opacity", label: "Opacity", defaultValue: 0.6, min: 0, max: 1, step: 0.05, decimals: 2 },
    ],
    presets: [
      { id: "default", label: "Default", values: {} },
      { id: "deep", label: "Deep freeze", values: { haze: 0.75, frost: 0.35, strength: 1.2, meltRadius: 0.18 } },
      { id: "light", label: "Light frost", values: { haze: 0.25, frost: 0.05, strength: 0.45, opacity: 0.4 } },
    ],
  }),
  shatter: defineEffectSchema<ShatterOptions>({
    params: [
      { kind: "scrub", key: "radius", label: "Lens radius", defaultValue: 0.4, min: 0.1, max: 1, step: 0.02, decimals: 2 },
      { kind: "scrub", key: "tilt", label: "Shard tilt", defaultValue: 2, min: 0, max: 3, step: 0.1, decimals: 1 },
      { kind: "scrub", key: "strength", label: "Lift strength", defaultValue: 1, min: 0, max: 1, step: 0.05, decimals: 2 },
      { kind: "scrub", key: "lift", label: "Lift height (px)", defaultValue: 30, min: 0, max: 80, step: 2, decimals: 0 },
      { kind: "scrub", key: "shards", label: "Irregularity", defaultValue: 1, min: 0, max: 1, step: 0.05, decimals: 2 },
    ],
    presets: [
      { id: "default", label: "Default", values: {} },
      { id: "subtle", label: "Subtle lift", values: { radius: 0.3, tilt: 1, strength: 0.65, lift: 18 } },
      { id: "dramatic", label: "Dramatic", values: { radius: 0.55, tilt: 2.8, strength: 1, lift: 52 } },
    ],
  }),
  glitch: defineEffectSchema<GlitchOptions>({
    params: [
      { kind: "scrub", key: "intensity", label: "Intensity", defaultValue: 1, min: 0, max: 2, step: 0.05, decimals: 2 },
      { kind: "scrub", key: "rate", label: "Pattern rate (Hz)", defaultValue: 24, min: 2, max: 60, step: 1, decimals: 0 },
      { kind: "scrub", key: "interval", label: "Burst interval (s)", defaultValue: 3, min: 0, max: 8, step: 0.2, decimals: 1 },
      { kind: "scrub", key: "rgbShift", label: "RGB split (px)", defaultValue: 4, min: 0, max: 20, step: 1, decimals: 0 },
      { kind: "scrub", key: "blocks", label: "Block tears", defaultValue: 0.5, min: 0, max: 1, step: 0.05, decimals: 2 },
    ],
    presets: [
      { id: "default", label: "Default", values: {} },
      { id: "constant", label: "Live static", values: { intensity: 1.2, interval: 0, rate: 30, rgbShift: 8 } },
      { id: "calm", label: "Subtle pulse", values: { intensity: 0.5, interval: 4.5, rate: 12, blocks: 0.2 } },
    ],
  }),
  clouds: defineEffectSchema<CloudsOptions>({
    params: [
      { kind: "scrub", key: "density", label: "Mist density", defaultValue: 2.5, min: 0.2, max: 5, step: 0.1, decimals: 1 },
      { kind: "scrub", key: "speed", label: "Drift speed", defaultValue: 0.6, min: 0, max: 2, step: 0.05, decimals: 2 },
      { kind: "scrub", key: "cover", label: "Cloud cover", defaultValue: 0.4, min: 0, max: 1, step: 0.05, decimals: 2 },
      { kind: "scrub", key: "opacity", label: "Opacity", defaultValue: 0.64, min: 0, max: 1, step: 0.02, decimals: 2 },
    ],
    presets: [
      { id: "default", label: "Default", values: {} },
      { id: "dense", label: "Dense fog", values: { density: 3.5, cover: 0.65, opacity: 0.8 } },
      { id: "wisp", label: "Light wisp", values: { density: 1.4, cover: 0.25, speed: 0.35, opacity: 0.45 } },
    ],
  }),
  ripple: defineEffectSchema<RippleOptions>({
    params: [
      { kind: "scrub", key: "amplitude", label: "Wave height", defaultValue: 0.5, min: 0, max: 3, step: 0.05, decimals: 2 },
      { kind: "scrub", key: "decay", label: "Wave decay", defaultValue: 1, min: 0.2, max: 4, step: 0.05, decimals: 2 },
      { kind: "scrub", key: "speed", label: "Wave speed", defaultValue: 0.65, min: 0.1, max: 2, step: 0.05, decimals: 2 },
      { kind: "scrub", key: "wavelength", label: "Wavelength (px)", defaultValue: 80, min: 20, max: 200, step: 4, decimals: 0 },
    ],
    presets: [
      { id: "default", label: "Default", values: {} },
      { id: "calm", label: "Calm pond", values: { amplitude: 0.35, decay: 1.4, wavelength: 100 } },
      { id: "surge", label: "Deep surge", values: { amplitude: 1.4, decay: 0.6, speed: 0.95, wavelength: 64 } },
    ],
  }),
};

export function getEffectTuningSchema(
  slug?: string | null,
): EffectTuningSchema | null {
  if (!slug || !Object.hasOwn(EFFECT_TUNING_SCHEMAS, slug)) return null;
  return EFFECT_TUNING_SCHEMAS[slug];
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Migrates legacy/invalid persisted effectProps to the real engine option contract.
 * Keeps valid unknown engine keys untouched when not part of a known broken legacy rename.
 */
export function normalizeEffectProps(
  slug: string | null | undefined,
  raw?: Record<string, unknown>,
): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const next: Record<string, unknown> = { ...raw };
  // An override is a bag of engine options. React owns these properties.
  for (const key of [
    "__proto__", "constructor", "prototype", "key", "ref", "children", "style", "className",
  ]) {
    delete next[key];
  }

  if (slug === "vhs") {
    if (typeof next.distortion === "number" && Number.isFinite(next.distortion)) {
      if (next.wave === undefined) next.wave = clampNumber(next.distortion, 0, 3);
      delete next.distortion;
    }
    if (typeof next.noise === "number" && Number.isFinite(next.noise)) {
      if (next.grain === undefined) next.grain = clampNumber(next.noise, 0, 1);
      delete next.noise;
    }
    if (typeof next.chroma === "number" && Number.isFinite(next.chroma)) {
      if (next.aberration === undefined)
        next.aberration = clampNumber(next.chroma, 0, 8);
      delete next.chroma;
    }
  } else if (slug === "frost") {
    if (typeof next.blur === "number" && Number.isFinite(next.blur)) {
      if (next.haze === undefined) {
        next.haze = roundTo(
          clampNumber(next.blur > 1 ? next.blur / 4 : next.blur, 0, 1),
          2,
        );
      }
      delete next.blur;
    }
    if (typeof next.radius === "number" && Number.isFinite(next.radius)) {
      if (next.meltRadius === undefined) {
        const fraction = next.radius > 1 ? next.radius / 600 : next.radius;
        next.meltRadius = roundTo(clampNumber(fraction, 0.05, 0.8), 2);
      }
      delete next.radius;
    }
  } else if (slug === "shatter") {
    if (typeof next.radius === "number" && Number.isFinite(next.radius)) {
      if (next.radius > 1.5) {
        next.radius = roundTo(clampNumber(next.radius / 450, 0.1, 1), 2);
      } else {
        next.radius = roundTo(clampNumber(next.radius, 0.1, 1), 2);
      }
    }
    if (typeof next.strength === "number" && Number.isFinite(next.strength)) {
      if (next.strength > 1) {
        if (next.tilt === undefined) {
          next.tilt = roundTo(clampNumber(next.strength, 0, 3), 1);
        }
        next.strength = 1;
      } else {
        next.strength = roundTo(clampNumber(next.strength, 0, 1), 2);
      }
    }
  } else if (slug === "glitch") {
    if (typeof next.speed === "number" && Number.isFinite(next.speed)) {
      if (next.rate === undefined) {
        next.rate = Math.round(clampNumber(next.speed * 24, 2, 60));
      }
      delete next.speed;
    }
  } else if (slug === "ripple") {
    if (typeof next.strength === "number" && Number.isFinite(next.strength)) {
      if (next.amplitude === undefined) {
        next.amplitude = roundTo(clampNumber(next.strength, 0, 3), 2);
      }
      delete next.strength;
    }
    if (typeof next.damping === "number" && Number.isFinite(next.damping)) {
      if (next.decay === undefined) {
        next.decay = roundTo(clampNumber((1 - next.damping) * 33, 0.2, 4), 2);
      }
      delete next.damping;
    }
  }

  // Sanitize against schema types/ranges if schema exists
  const schema = getEffectTuningSchema(slug);
  if (schema) {
    for (const param of schema.params) {
      const value = next[param.key];
      if (value === undefined) continue;
      if (param.kind === "scrub") {
        if (typeof value !== "number" || !Number.isFinite(value)) {
          delete next[param.key];
        } else {
          next[param.key] = roundTo(
            clampNumber(value, param.min, param.max),
            param.decimals,
          );
        }
      } else if (param.kind === "toggle") {
        if (typeof value !== "boolean") delete next[param.key];
      } else if (param.kind === "choice") {
        if (
          typeof value !== "string" ||
          !param.options.some((opt) => opt.id === value)
        ) {
          delete next[param.key];
        }
      }
    }
  }

  // An explicit {} means "use the engine defaults". Undefined inherits the
  // manifest, which may contain a completely different set of options.
  return next;
}

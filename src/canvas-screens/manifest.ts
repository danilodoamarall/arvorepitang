import { AppShellScreen } from "./screens/app-shell";
import { AuthGlassScreen } from "./screens/auth-glass";
import { HeroStudioScreen } from "./screens/hero-studio";
import { MetricsCardScreen } from "./screens/metrics-card";
import type {
  CanvasArtboardDefinition,
  CanvasFlowConnection,
} from "./types";

export const CANVAS_ARTBOARDS: CanvasArtboardDefinition[] = [
  {
    id: "hero-studio",
    name: "Hero Studio",
    description:
      "Desktop SaaS landing hero with an interactive 3D ChromeObject stage.",
    device: "desktop",
    x: 40,
    y: 40,
    width: 1080,
    height: 680,
    usesEffects: ["chrome-object"],
    Component: HeroStudioScreen,
  },
  {
    id: "auth-glass",
    name: "Auth Mobile",
    description:
      "Mobile sign-in flow wrapped in Canvas UI Glass refraction.",
    device: "mobile",
    x: 1220,
    y: 40,
    width: 390,
    height: 780,
    effect: { slug: "glass" },
    usesEffects: ["glass"],
    Component: AuthGlassScreen,
  },
  {
    id: "metrics-card",
    name: "Telemetry Card",
    description:
      "Interactive GPU throughput card with live timeframe switching and Liquid overlay.",
    device: "card",
    x: 1710,
    y: 160,
    width: 480,
    height: 420,
    effect: { slug: "liquid" },
    usesEffects: ["liquid"],
    Component: MetricsCardScreen,
  },
  {
    id: "app-shell",
    name: "Casca de aplicação",
    description:
      "Supernova Catálogo 1:1 — trilho lateral recolhível, topo fixo e painel de visão geral.",
    device: "desktop",
    x: 40,
    y: 920,
    width: 1280,
    height: 800,
    defaultTheme: "dark",
    Component: AppShellScreen,
  },
];

export const CANVAS_FLOWS: CanvasFlowConnection[] = [
  {
    id: "flow-hero-auth",
    fromId: "hero-studio",
    toId: "auth-glass",
    label: "Get started",
  },
  {
    id: "flow-auth-metrics",
    fromId: "auth-glass",
    toId: "metrics-card",
    label: "Sign in",
  },
];

export function placeNextArtboard(
  existing: Pick<CanvasArtboardDefinition, "x" | "y" | "width">[],
  gap = 100,
): { x: number; y: number } {
  if (existing.length === 0) return { x: 40, y: 40 };
  const rightmost = existing.reduce((best, item) =>
    item.x + item.width > best.x + best.width ? item : best,
  );
  return {
    x: rightmost.x + rightmost.width + gap,
    y: rightmost.y,
  };
}

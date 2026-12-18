import type { Metadata } from "next";

import { loadCanvasScreenSources } from "@/canvas-screens/server-sources";
import { CanvasToolsClient } from "@/components/canvas/canvas-tools-client";

export const metadata: Metadata = {
  title: "Canvas",
  description:
    "Paper-class HTML-native design engineering canvas with live WebGL/WebGPU effects, responsive mirrors, QA overlays, review pins, and multi-framework code export.",
  alternates: { canonical: "/canvas" },
};

export default async function CanvasPage() {
  const screenSources = await loadCanvasScreenSources();
  return <CanvasToolsClient screenSources={screenSources} />;
}

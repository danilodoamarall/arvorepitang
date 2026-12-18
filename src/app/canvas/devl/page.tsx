import { CanvasToolsClient } from "@/components/canvas/canvas-tools-client";

export const metadata = {
  title: "Devl · Canvas",
  description:
    "42 interactive React screens in a dedicated local Canvas workspace.",
};

export default function DevlPage() {
  return <CanvasToolsClient collection="devl" />;
}

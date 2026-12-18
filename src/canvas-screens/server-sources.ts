import fs from "node:fs";
import path from "node:path";

import postcss from "postcss";

import { highlight } from "@/components/docs/highlight";

import { CANVAS_ARTBOARDS } from "./manifest";

interface SourceFile {
  filePath: string;
  code: string;
}

export interface ScreenSourceEntry extends SourceFile {
  html: string;
  files: SourceFile[];
  packages: string[];
  styles: { theme: string };
  kitCss?: string;
}

// Keep the export aligned with the actual Studio tokens. Never copy global
// root selectors into a consumer that may already have its own theme.
function readExportStyles() {
  const css = fs.readFileSync(
    path.join(process.cwd(), "src/app/globals.css"),
    "utf8",
  );
  const theme: string[] = [];
  const kit: string[] = [];
  for (const node of postcss.parse(css).nodes) {
    if (node.type === "atrule") {
      if (node.name === "custom-variant" && /^dark\b/.test(node.params)) {
        theme.push(node.toString() + (node.nodes ? "" : ";"));
      } else if (node.name === "theme" && node.params === "inline") {
        theme.push(node.toString());
      }
    } else if (node.type === "rule") {
      if (node.selector.includes(".design-supernova")) {
        kit.push(node.toString());
      } else {
        const selectors = node.selectors.filter(
          (s) => s === ".canvas-theme-light" || s === ".canvas-theme-dark",
        );
        if (selectors.length) theme.push(node.clone({ selectors }).toString());
      }
    }
  }
  return { styles: { theme: theme.join("\n\n") }, kitCss: kit.join("\n\n") };
}

function readSource(filePath: string): SourceFile {
  return {
    filePath,
    code: fs.readFileSync(path.join(process.cwd(), filePath), "utf8"),
  };
}

export async function loadCanvasScreenSources(): Promise<
  Record<string, ScreenSourceEntry>
> {
  const { styles, kitCss } = readExportStyles();
  // Only include explicitly public client modules. Never follow arbitrary
  // import paths supplied by a screen into private project files.
  const files = new Map<string, SourceFile>();
  const sharedFile = (filePath: string) => {
    if (!files.has(filePath)) files.set(filePath, readSource(filePath));
    return files.get(filePath)!;
  };
  const entries = await Promise.all(
    CANVAS_ARTBOARDS.map(async (artboard) => {
      const filePath = `src/canvas-screens/screens/${artboard.id}.tsx`;
      if (!fs.existsSync(path.join(process.cwd(), filePath))) return null;
      const screen = readSource(filePath);
      const dependencies: SourceFile[] = [];
      const packages = ["react"];
      const supernova = screen.code.includes(
        "@/canvas-screens/kits/supernova/",
      );
      if (supernova) {
        dependencies.push(
          sharedFile("src/canvas-screens/kits/supernova/atoms.tsx"),
          sharedFile("src/canvas-screens/kits/supernova/icons.tsx"),
        );
      }
      if (supernova || screen.code.includes("@/lib/utils")) {
        dependencies.push(sharedFile("src/lib/utils.ts"));
        packages.push("clsx", "tailwind-merge");
      }
      if (screen.code.includes("@/components/icons")) {
        dependencies.push(sharedFile("src/components/icons.tsx"));
        packages.push("@hugeicons/react", "@hugeicons/core-free-icons");
      }
      if (screen.code.includes("@/components/canvas/artboard-portal")) {
        dependencies.push(
          sharedFile("src/components/canvas/artboard-portal.tsx"),
        );
        packages.push("react-dom");
      }
      if (screen.code.includes("next/dynamic")) packages.push("next");

      const entry: ScreenSourceEntry = {
        ...screen,
        html: await highlight(screen.code, "tsx"),
        styles,
        files: dependencies,
        packages,
        kitCss: supernova ? kitCss : undefined,
      };
      return [artboard.id, entry] as const;
    }),
  );
  return Object.fromEntries(entries.filter((entry) => entry !== null));
}

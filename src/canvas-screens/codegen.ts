import type {
  ProjectedArtboardExport,
  ThemeOverride,
} from "../components/canvas/studio-document";
import { buildInstallCommand } from "../components/docs/install-tabs";
import type { RendererId } from "../components/docs/renderer";

import { getWrapEffectMeta } from "./effect-bridge";
import type { ScreenSourceEntry } from "./server-sources";
import type { CanvasFrameworkId } from "./types";

function toViewName(slug: string): string {
  const pascal = slug
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
  return /^[A-Za-z_$]/.test(pascal) ? pascal : `Artboard${pascal}`;
}

// One JS expression can appear in JSX, Svelte markup or a single-quoted
// Vue binding. Protect HTML delimiters without changing the decoded value.
function literal(value: unknown): string {
  return JSON.stringify(value).replace(
    /[<>&'\u2028\u2029]/g,
    (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"),
  );
}

function effectAttributes(
  props: ProjectedArtboardExport["effectProps"],
  vue = false,
) {
  if (!props) return "";
  if (Object.keys(props).some((key) => !/^[A-Za-z_][\w-]*$/.test(key))) {
    const options = literal(props);
    return vue ? ` v-bind='${options}'` : ` {...${options}}`;
  }
  return Object.entries(props)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => {
      return vue
        ? ` :${key}='${literal(value)}'`
        : ` ${key}={${literal(value)}}`;
    })
    .join("");
}

export function getExportFrameClasses(
  width: number,
  height: number,
  themeOverride: ThemeOverride,
): string {
  const themeClass =
    themeOverride === "dark"
      ? "canvas-theme-dark dark"
      : themeOverride === "light"
        ? "canvas-theme-light"
        : "";
  return [
    "@container",
    `h-[${height}px]`,
    `w-[${width}px]`,
    "overflow-hidden",
    "bg-background",
    "text-foreground",
    themeClass,
  ]
    .filter(Boolean)
    .join(" ");
}

export const ARTBOARD_THEME_CSS_SNIPPET = `/* Include once in your stylesheet for isolated Light/Dark artboards under an opposite host theme. */
@custom-variant dark (
  &:where(.canvas-theme-dark, .canvas-theme-dark *),
  &:where(.dark, .dark *):not(:where(.canvas-theme-light, .canvas-theme-light *))
);
.canvas-theme-light { color-scheme: light; --background: oklch(1 0 0); --foreground: oklch(0.145 0 0); --card: oklch(1 0 0); --muted: oklch(0.945 0 0); --muted-foreground: oklch(0.556 0 0); --border: oklch(0 0 0 / 12%); }
.canvas-theme-dark  { color-scheme: dark;  --background: oklch(0.145 0 0); --foreground: oklch(0.985 0 0); --card: oklch(0.205 0 0); --muted: oklch(0.269 0 0); --muted-foreground: oklch(0.708 0 0); --border: oklch(1 0 0 / 13%); }`;

export function buildArtboardInstallCommands(
  projected: ProjectedArtboardExport,
  options: {
    managerId: string;
    frameworkId: CanvasFrameworkId;
    renderer: RendererId;
  },
): string[] {
  return projected.usesEffects.map((slug) =>
    buildInstallCommand(
      options.managerId,
      slug,
      options.frameworkId,
      options.renderer,
    ),
  );
}

function vanillaMount(
  projected: ProjectedArtboardExport,
  base: string,
  renderer: RendererId,
  frameClass: string,
) {
  const options = projected.effectProps ?? {};
  const engine = base + (renderer === "webgpu" ? "WebGPU" : "Vanilla");
  const layer = options.layer ?? (base === "Canvas" ? "background" : "page");
  const behind =
    layer === "background" ||
    (base === "Glitch" && Boolean(options.src || options.media));
  const capture =
    !behind &&
    layer === "page" &&
    (base !== "Asciify" || options.source === "page");

  return `import { create${base}${capture ? ", supportsHtmlInCanvas" : ""} } from "./components/canvasui/${engine}";

// Pass your port of src/canvas-screens/screens/${projected.sourceId}.tsx as screen.
export function mount${toViewName(projected.sourceId)}View(root: HTMLElement, screen?: Node) {
  const frame = document.createElement("div");
  frame.className = "relative isolate ${frameClass}";
  frame.dataset.canvasScreen = ${literal(projected.sourceId)};
  const source = document.createElement("canvas");
  const content = document.createElement("div");
  const output = document.createElement("canvas");
  const native = ${capture ? "supportsHtmlInCanvas()" : "false"};
  source.setAttribute("layoutsubtree", "true");
  source.className = "absolute inset-0 size-full";
  source.hidden = !native;
  content.className = "relative size-full overflow-auto";
  content.append(screen ?? ${literal(projected.name)});
  output.setAttribute("aria-hidden", "true");
  output.className = "pointer-events-none absolute inset-0 size-full${behind ? " -z-10" : ""}";
  frame.append(source, output);
  if (native) source.append(content);
  else output.before(content);
  root.append(frame);

  const effect = create${base}({ source, content, output }, ${literal(options)});
  if (!effect && native) {
    source.hidden = true;
    output.before(content);
  }
  return {
    frame, content, effect,
    destroy() {
      effect?.destroy();
      frame.remove();
    },
  };
}`;
}

export function buildArtboardSnippet(
  projected: ProjectedArtboardExport,
  options: { frameworkId: CanvasFrameworkId; renderer: RendererId },
): string {
  const { frameworkId, renderer } = options;
  const custom = projected.snippets?.[frameworkId];
  if (custom?.trim()) return custom;

  const { sourceId, name, width, height, themeOverride, effectProps } =
    projected;
  const view = toViewName(sourceId);
  const base = getWrapEffectMeta(projected.effectSlug)?.base;
  const component = view + (base ? "View" : "Frame");
  const frame = getExportFrameClasses(width, height, themeOverride);
  const title = literal(base ? name : `${name} (${width}x${height})`);
  const port = `Port src/canvas-screens/screens/${sourceId}.tsx (React TSX) into the content slot.`;
  const effectImport = base
    ? `import { ${base} } from "@/components/canvasui/${base}";\n`
    : "";
  const wrap = (content: string) => {
    if (!base) return content;
    const classProp =
      frameworkId === "react" || frameworkId === "preact"
        ? "className"
        : "class";
    const props = effectAttributes(effectProps, frameworkId === "vue");
    const inner = content.replaceAll("\n", "\n  ");
    return `<${base} ${classProp}="size-full"${props}>\n      ${inner}\n    </${base}>`;
  };

  switch (frameworkId) {
    case "vue": {
      const slot = `<slot>
      <p class="p-6 text-sm text-muted-foreground" v-text='${title}' />
    </slot>`;
      return `<!-- ${port} -->
${
  base
    ? `<script setup lang="ts">
import ${base} from "@/components/canvasui/${base}.vue";
</script>
`
    : ""
}
<template>
  <div class="${frame}" data-canvas-screen="${sourceId}">
    ${wrap(slot)}
  </div>
</template>`;
    }
    case "svelte": {
      const slot = `{#if children}
      {@render children()}
    {:else}
      <p class="p-6 text-sm text-muted-foreground">{${title}}</p>
    {/if}`;
      return `<!-- ${port} -->
<script lang="ts">
${base ? `  import ${base} from "$lib/components/canvasui/${base}.svelte";\n` : ""}  let { children }: { children?: import("svelte").Snippet } = $props();
</script>

<div class="${frame}" data-canvas-screen="${sourceId}">
    ${wrap(slot)}
</div>`;
    }
    case "solid":
    case "preact": {
      const solid = frameworkId === "solid";
      const typeImport = solid
        ? 'import type { JSX } from "solid-js";'
        : 'import type { ComponentChildren } from "preact";';
      const params = solid
        ? "props: { children?: JSX.Element }"
        : "{ children }: { children?: ComponentChildren }";
      const slot = `{${solid ? "props.children" : "children"} ?? (
      <p class="p-6 text-sm text-muted-foreground">{${title}}</p>
    )}`;
      return `${typeImport}
${effectImport}
// ${port}
export function ${component}(${params}) {
  return (
    <div class="${frame}" data-canvas-screen="${sourceId}">
      ${wrap(slot)}
    </div>
  );
}`;
    }
    case "vanilla":
      if (base) return vanillaMount(projected, base, renderer, frame);
      return `// ${port}
export function mount${component}(root: HTMLElement, screen?: Node): HTMLDivElement {
  const frame = document.createElement("div");
  frame.className = "${frame}";
  frame.dataset.canvasScreen = ${literal(sourceId)};
  frame.append(screen ?? ${title});
  root.append(frame);
  return frame;
}`;
    case "react":
      return `${effectImport}import { ${view}Screen } from "@/canvas-screens/screens/${sourceId}";

export function ${component}() {
  return (
    <div className="${frame}">
      ${wrap(`<${view}Screen />`)}
    </div>
  );
}`;
  }
}

// Screen source can contain its own Markdown examples. Fence the entire file.
function fenced(code: string, language = "") {
  const longest = Array.from(code.matchAll(/`{3,}/g)).reduce(
    (max, [run]) => Math.max(max, run.length),
    2,
  );
  const fence = "`".repeat(longest + 1);
  return `${fence}${language}\n${code.trimEnd()}\n${fence}`;
}

export function buildArtboardPrompt(
  projected: ProjectedArtboardExport,
  options: {
    managerId: string;
    frameworkId: CanvasFrameworkId;
    renderer: RendererId;
    screenCode?: string;
    source?: ScreenSourceEntry;
  },
): string {
  const installs = buildArtboardInstallCommands(projected, options);
  const snippet = buildArtboardSnippet(projected, options);
  const { source, frameworkId, renderer } = options;
  const screenCode = source?.code ?? options.screenCode;
  const filePath =
    source?.filePath ?? `src/canvas-screens/screens/${projected.sourceId}.tsx`;
  const needsPort =
    frameworkId !== "react" && !projected.snippets?.[frameworkId]?.trim();
  const css = [
    projected.themeOverride !== "inherit"
      ? (source?.styles?.theme ?? ARTBOARD_THEME_CSS_SNIPPET)
      : "",
    source?.kitCss,
  ]
    .filter(Boolean)
    .join("\n\n");

  return [
    `# Canvas Studio · ${projected.name}`,
    projected.description,
    `Source file \x60${filePath}\x60 (React TSX)`,
    `Viewport ${projected.width}×${projected.height} (${projected.device}) · Theme ${projected.themeOverride} · ${frameworkId} · ${renderer.toUpperCase()}`,
    needsPort
      ? "The usage example provides a frame and an optional Effect. Port the React source, its interactions and any dependencies to the content slot."
      : "",
    "Use Tailwind CSS v4 with the project tokens. Resolve @/ to your source directory and $lib to src/lib in SvelteKit. Match the installed component paths to those aliases.",
    installs.length
      ? `## Install Canvas UI components\n\n${fenced(installs.join("\n"), "sh")}`
      : "",
    `## Usage\n\n${fenced(snippet)}`,
    source?.packages?.length
      ? `React source dependencies · ${source.packages.join(", ")}`
      : "",
    source?.kitCss
      ? "Load DM Sans and Raleway and set --font-dm-sans and --font-raleway to those font families."
      : "",
    screenCode?.includes("@/components/docs/live/")
      ? "Use the installed components/canvasui modules in place of the Studio-only components/docs/live imports. Copy any referenced public assets, including /logo-icon.svg for the Hero."
      : "",
    css
      ? `## Theme CSS\n\nMerge once after the Tailwind import. Replace any existing dark variant.\n\n${fenced(css, "css")}`
      : "",
    screenCode
      ? `## Screen source · ${filePath}\n\n${fenced(screenCode, "tsx")}`
      : "",
    ...(source?.files ?? []).map(
      (file) =>
        `## ${file.filePath}\n\n${fenced(file.code, file.filePath.endsWith(".tsx") ? "tsx" : "ts")}`,
    ),
  ]
    .filter(Boolean)
    .join("\n\n");
}

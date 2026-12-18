#!/usr/bin/env node
// Check the same wrappers and snippets a consumer installs. Run after npm run registry.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

import tailwindcss from "@tailwindcss/postcss";
import { chromium } from "playwright";
import { compileScript, compileTemplate, parse } from "@vue/compiler-sfc";
import { buildSync } from "esbuild";
import postcss from "postcss";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { compile } from "svelte/compiler";
import ts from "typescript";

const require = createRequire(import.meta.url);
const read = (filename) => fs.readFileSync(filename, "utf8");
const registry = path.resolve("public/r");
const targets = ["react", "preact", "solid", "vanilla", "vue", "svelte"];
const renderers = ["webgl", "webgpu"];

function write(dir, target, source) {
  const filename = path.resolve(dir, target);
  assert.ok(filename.startsWith(dir + path.sep), `Unexpected target ${target}`);
  fs.mkdirSync(path.dirname(filename), { recursive: true });
  fs.writeFileSync(filename, source);
  return filename;
}

function bundle(contents, resolveDir, outfile, sourceDir) {
  buildSync({
    stdin: { contents, resolveDir, loader: "tsx" },
    bundle: true,
    format: "cjs",
    platform: "node",
    external: [
      "react",
      "react-dom",
      "next",
      "shiki",
      "postcss",
      "@hugeicons/*",
      "three",
      "vgpu",
    ],
    jsx: "automatic",
    alias: { "@": sourceDir },
    outfile,
  });
  return require(outfile);
}

function checkTypes(dir, files, framework) {
  const program = ts.createProgram(files, {
    noEmit: true,
    strict: true,
    skipLibCheck: true,
    esModuleInterop: true,
    target: ts.ScriptTarget.ES2022,
    lib: ["lib.esnext.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
    jsx: framework === "solid" ? ts.JsxEmit.Preserve : ts.JsxEmit.ReactJSX,
    jsxImportSource:
      framework === "vanilla"
        ? undefined
        : framework === "solid"
          ? "solid-js"
          : framework,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    paths: { "@/*": [dir.replaceAll("\\", "/") + "/*"] },
    types: ["@webgpu/types"],
  });
  const errors = ts.getPreEmitDiagnostics(program);
  if (errors.length) {
    throw new Error(
      ts.formatDiagnostics(errors, {
        getCurrentDirectory: () => dir,
        getCanonicalFileName: (name) => name,
        getNewLine: () => "\n",
      }),
    );
  }
}

function compileComponent(filename) {
  const source = read(filename);
  if (filename.endsWith(".svelte")) {
    compile(source, { filename, generate: "client" });
    return;
  }
  const { descriptor, errors } = parse(source, { filename });
  assert.deepEqual(errors, [], filename);
  const id = "canvas-export";
  const script =
    descriptor.script || descriptor.scriptSetup
      ? compileScript(descriptor, {
          id,
          fs: { fileExists: fs.existsSync, readFile: read },
        })
      : undefined;
  const result = compileTemplate({
    source: descriptor.template.content,
    id,
    filename,
    compilerOptions: { bindingMetadata: script?.bindings },
  });
  assert.deepEqual(result.errors, [], filename);
}

function checkComponentLibrary(work) {
  const { items } = JSON.parse(read(path.join(registry, "registry.json")));
  for (const ext of ["vue", "svelte"]) {
    const sources = fs
      .readdirSync("src/lib", { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map(({ name }) => path.resolve("src/lib", name, `${name}.${ext}`))
      .filter((filename) => fs.existsSync(filename));
    for (const source of sources) compileComponent(source);
    const artifacts = items.filter(
      ({ name }) => name.endsWith("-" + ext) || name.endsWith(`-${ext}-webgpu`),
    );
    assert.ok(
      sources.length >= 41 && artifacts.length >= 80,
      `Incomplete ${ext} catalog`,
    );
    for (const { name } of artifacts) {
      const item = JSON.parse(read(path.join(registry, name + ".json")));
      const component = item.files.find((file) =>
        file.target.endsWith("." + ext),
      );
      assert.ok(component, `Missing component for ${name}`);
      compileComponent(
        write(path.join(work, name), component.target, component.content),
      );
    }
    console.log(
      `PASS ${ext} · ${sources.length} source components, ${artifacts.length} registry components`,
    );
  }
}

const sample = {
  id: "pricing",
  sourceId: "pricing",
  name: "Orders <2026> & {pending} {{text}} \n\"'`",
  device: "desktop",
  width: 1080,
  height: 680,
  themeOverride: "light",
  usesEffects: [],
};
const specialFont =
  "\"Fira Code\", monospace & '<test>' \\ \n </script> {name}";

function checkTarget(studio, work, frameworkId, renderer) {
  const dir = path.join(work, `${frameworkId}-${renderer}`);
  const options = { frameworkId, renderer, managerId: "npm" };
  const sfc = frameworkId === "vue" || frameworkId === "svelte";
  const files = [];
  if (frameworkId === "react") {
    files.push(
      write(
        dir,
        "canvas-screens/screens/pricing.tsx",
        "export function PricingScreen() { return <div>Price</div>; }",
      ),
    );
  }
  for (const effect of [null, ...studio.CANVAS_WRAP_EFFECTS]) {
    const projected = {
      ...sample,
      effectSlug: effect?.slug,
      usesEffects: effect ? [effect.slug] : [],
      effectProps:
        effect?.slug === "asciify"
          ? {
              fontFamily: specialFont,
              colors: ["#aabbcc", "rgb(0, 1, 2)"],
              keepText: false,
            }
          : effect?.slug === "glass"
            ? { shape: "rectangle", size: 68 }
            : {},
    };
    const commands = studio.buildArtboardInstallCommands(projected, options);
    assert.equal(commands.length, effect ? 1 : 0);
    if (effect) {
      const item = commands[0].split("@canvas-ui/").at(-1);
      assert.equal(
        item,
        `${effect.slug}-${frameworkId}${renderer === "webgpu" ? "-webgpu" : ""}`,
      );
      const installed = JSON.parse(read(path.join(registry, item + ".json")));
      for (const file of installed.files) {
        const filename = write(dir, file.target, file.content);
        if (!sfc) files.push(filename);
      }
    }

    const snippet = studio.buildArtboardSnippet(projected, options);
    for (const expected of [
      "@container",
      "w-[1080px]",
      "h-[680px]",
      "canvas-theme-light",
    ]) {
      assert.ok(
        snippet.includes(expected),
        `Missing ${expected} in ${frameworkId}`,
      );
    }
    if (effect?.slug === "asciify") {
      assert.ok(!snippet.includes(specialFont), "raw string in markup");
      const literals = snippet.match(/"(?:[^"\\]|\\.)*"/g) ?? [];
      assert.ok(
        literals.some((s) => JSON.parse(s) === specialFont),
        `Font changed in ${frameworkId}`,
      );
    }
    if (frameworkId === "vanilla" && effect) {
      assert.ok(
        !snippet.includes("querySelector"),
        "Vanilla needs a self-contained mount",
      );
    }
    if (sfc && effect) {
      const component =
        frameworkId === "vue"
          ? `components/canvasui/${effect.base}.vue`
          : `src/lib/components/canvasui/${effect.base}.svelte`;
      assert.ok(fs.existsSync(path.join(dir, component)));
      assert.ok(snippet.includes(component.replace("src/lib", "$lib")));
    }
    const ext = sfc ? frameworkId : frameworkId === "vanilla" ? "ts" : "tsx";
    const filename = write(
      dir,
      `usage-${effect?.slug ?? "empty"}.${ext}`,
      snippet,
    );
    if (sfc) compileComponent(filename);
    else files.push(filename);
  }
  if (!sfc) checkTypes(dir, files, frameworkId);
  console.log(
    `PASS ${frameworkId} ${renderer} · ${studio.CANVAS_WRAP_EFFECTS.length} Effects + no Effect`,
  );
}

async function checkBrowser(dir, css, projected) {
  const result = await postcss([tailwindcss({ base: dir })]).process(
    `@import "tailwindcss" source(none);
     @source "./frame.tsx";
     @source "./canvas-screens";
     @source "../vanilla-webgl/usage-glass.ts";
     ${css}`,
    { from: path.join(dir, "consumer.css") },
  );
  const { outputFiles } = buildSync({
    stdin: {
      contents: `
        import { createRoot } from "react-dom/client";
        import { AppShellFrame } from "./frame";
        import { mountPricingView } from "../vanilla-webgl/usage-glass";
        createRoot(document.querySelector("#app")).render(<AppShellFrame />);
        const button = document.createElement("button");
        button.textContent = "Unmount Glass";
        const glass = mountPricingView(document.querySelector("#effect"), button);
        button.onclick = () => glass.destroy();
      `,
      resolveDir: dir,
      loader: "tsx",
    },
    alias: { "@": dir },
    jsx: "automatic",
    platform: "browser",
    bundle: true,
    write: false,
  });
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_EXECUTABLE,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 960 },
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setContent(
      "<!doctype html><div id='app'></div><section id='effect'></section>",
    );
    await page.addStyleTag({ content: result.css });
    await page.addScriptTag({ content: outputFiles[0].text });
    const toggle = page.getByRole("button", { name: "Recolher a navegação" });
    await toggle.click({ timeout: 5000 });
    assert.equal(
      await page
        .getByRole("button", { name: "Expandir a navegação" })
        .getAttribute("aria-expanded"),
      "false",
    );
    const projects = page.getByRole("button", { name: "Projetos" });
    await projects.click();
    assert.equal(await projects.getAttribute("aria-current"), "page");
    const frame = page.locator("#app > div");
    const rect = await frame.boundingBox();
    assert.equal(rect.width, projected.width);
    assert.equal(rect.height, projected.height);
    assert.equal(
      await frame.evaluate((node) => getComputedStyle(node).colorScheme),
      "dark",
    );
    assert.equal(await page.locator("#effect canvas").count(), 2);
    await page.getByRole("button", { name: "Unmount Glass" }).click();
    assert.equal(await page.locator("#effect > *").count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      "PASS Chromium · AppShell navigation and viewport, Vanilla Glass mount and teardown",
    );
  } finally {
    await browser.close();
  }
}

async function checkScreen(studio, work) {
  const dir = path.join(work, "screen");
  const screen = studio
    .resolveStudioNodes(studio.CANVAS_ARTBOARDS, studio.createEmptyDocument())
    .find((node) => node.id === "app-shell");
  assert.ok(
    screen,
    "Missing the AppShell screen used by the integration contract",
  );
  const projected = studio.projectArtboardForExport(screen);
  const sources = await studio.loadCanvasScreenSources();
  const source = sources[projected.sourceId];
  const options = {
    source,
    frameworkId: "react",
    managerId: "npm",
    renderer: "webgl",
  };
  const prompt = studio.buildArtboardPrompt(projected, options);
  const snippet = studio.buildArtboardSnippet(projected, options);
  assert.ok(prompt.includes(snippet));
  for (const dependency of [
    "clsx",
    "tailwind-merge",
    "--font-dm-sans",
    "--font-raleway",
  ]) {
    assert.ok(prompt.includes(dependency), `Missing ${dependency} in handoff`);
  }
  const css = prompt.match(/\x60{3}css\n([\s\S]*?)\n\x60{3}/)?.[1];
  assert.ok(css, "No theme CSS in the exported prompt");
  const root = postcss.parse(css);
  for (const selector of [
    ".canvas-theme-light",
    ".canvas-theme-dark",
    ".design-supernova",
  ]) {
    assert.ok(
      root.nodes.some(
        (n) => n.type === "rule" && n.selectors.includes(selector),
      ),
      `Inactive CSS for ${selector}`,
    );
  }
  const files = [write(dir, "frame.tsx", snippet)];
  for (const file of [source, ...source.files]) {
    assert.ok(
      prompt.includes(file.filePath) && prompt.includes(file.code.trimEnd()),
    );
    files.push(write(dir, file.filePath.replace(/^src\//, ""), file.code));
  }
  checkTypes(dir, files, "react");
  const consumer = bundle(
    'export * from "./frame";',
    dir,
    path.join(dir, "screen.cjs"),
    dir,
  );
  const markup = renderToStaticMarkup(createElement(consumer.AppShellFrame));
  assert.match(markup, /data-canvas-screen="app-shell"/);
  assert.match(markup, /aria-expanded="true"/);
  assert.match(markup, /<svg\b/);
  assert.match(markup, /design-supernova/);
  await checkBrowser(dir, css, projected);
  console.log(
    "PASS AppShell · isolated React consumer, kit, utilities, CSS and font variables",
  );
}

// The temporary consumer inherits npm dependencies only. Its @ alias points to
// the files supplied by the registry and prompt, never back to the Studio.
const work = fs.mkdtempSync(path.resolve("node_modules/.canvas-export-"));
try {
  const studio = bundle(
    `
    export * from "./src/canvas-screens/codegen";
    export { CANVAS_WRAP_EFFECTS } from "./src/canvas-screens/effect-bridge";
    export { CANVAS_ARTBOARDS } from "./src/canvas-screens/manifest";
    export { loadCanvasScreenSources } from "./src/canvas-screens/server-sources";
    export * from "./src/components/canvas/studio-document";
  `,
    process.cwd(),
    path.join(work, "studio.cjs"),
    path.resolve("src"),
  );
  assert.ok(
    studio.CANVAS_WRAP_EFFECTS.length >= 24,
    "Incomplete Studio Effect catalog",
  );
  checkComponentLibrary(work);
  for (const target of targets) {
    for (const renderer of renderers)
      checkTarget(studio, work, target, renderer);
  }
  await checkScreen(studio, work);
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}

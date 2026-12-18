import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { build } from "esbuild";
import { chromium } from "playwright";
import { compile } from "svelte/compiler";
import {
  EFFECT_TUNING_SCHEMAS,
  getEffectTuningSchema,
  normalizeEffectProps,
} from "../src/canvas-screens/effect-schemas.ts";
import { liveOptionsPatch } from "../src/lib/live-options.ts";
import { resolveOptions } from "../src/lib/options.ts";

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => readFileSync(path.resolve(root, file), "utf8");

test("each Studio control agrees with both engines and presets survive recovery", () => {
  for (const [slug, schema] of Object.entries(EFFECT_TUNING_SCHEMAS)) {
    const base = slug === "vhs" ? "VHS" : slug[0].toUpperCase() + slug.slice(1);
    for (const suffix of ["Vanilla", "WebGPU"]) {
      const source = read(`src/lib/${base}/${base}${suffix}.ts`);
      const defaults = /const DEFAULTS[^=]*=\s*\{([\s\S]*?)\n\};/.exec(source)?.[1];
      assert.ok(defaults, `Missing defaults for ${base}${suffix}`);
      for (const param of schema.params) {
        const line = new RegExp(`^\\s*${param.key}:\\s*([^,\\n]+)`, "m").exec(defaults);
        const name = `${base}${suffix}.${param.key}`;
        assert.ok(line, name);
        assert.equal(JSON.parse(line[1]), param.defaultValue, name);
      }
    }
    for (const preset of schema.presets ?? []) {
      assert.deepEqual(normalizeEffectProps(slug, preset.values), preset.values, `${slug}.${preset.id}`);
    }
  }
});

test("an explicit reset is distinct from inheritance, including unknown effect IDs", () => {
  assert.equal(normalizeEffectProps("glass", undefined), undefined);
  assert.deepEqual(normalizeEffectProps("glass", {}), {});
  assert.equal(getEffectTuningSchema("constructor"), null);
  assert.equal(getEffectTuningSchema("__proto__"), null);
  assert.deepEqual(normalizeEffectProps("constructor", { x: 1 }), { x: 1 });
  assert.deepEqual(normalizeEffectProps("vhs", { noise: 0.3, distortion: 2, chroma: 3 }), {
    grain: 0.3, wave: 2, aberration: 3,
  });
  assert.deepEqual(normalizeEffectProps("glass", { shape: "wrong", ior: 9, depth: 100, key: "remount" }), {
    ior: 2, depth: 100,
  });
});

test("complete snapshots reset removed keys while the public options API retains patch semantics", () => {
  const defaults = { depth: 250, size: 120, blur: 0 };
  const first = { depth: 33, size: 70 };
  const next = { blur: 1.6 };
  const config = { ...defaults, ...first };
  assert.deepEqual(resolveOptions(defaults, next), next);
  Object.assign(config, resolveOptions(defaults, liveOptionsPatch(first, next)));
  assert.deepEqual(config, { ...defaults, ...next });
});

// Bundle the same public wrappers as Studio. Use a local virtual component
// for changing Svelte props after onMount's asynchronous tick.
async function bundleFixture() {
  const probe = `
    <script>
      import Glass from "./src/lib/Glass/Glass.svelte";
      let size = $state(80);
      export function change(value) { size = value; }
    </script>
    <Glass class="lens" {size}><div data-glass-target>Sample</div></Glass>
  `;
  const { outputFiles } = await build({
    stdin: {
      resolveDir: root,
      loader: "tsx",
      contents: `
        import { createRoot } from "react-dom/client";
        import { flushSync } from "react-dom";
        import { Glass } from "./src/components/docs/live/Glass";
        import { createCanvasBoard } from "./src/lib/CanvasBoard/CanvasBoardVanilla";
        import { useLiveRendererStatus } from "./src/components/docs/live-renderer";
        import { reportWebGPUFailure } from "./src/lib/webgpu-status";
        import { mount } from "svelte";
        import Probe from "svelte-probe";
        const el = id => document.getElementById(id);
        const board = createCanvasBoard({ viewport: el("viewport"), world: el("world") });
        const preview = createRoot(el("react"));
        function Status() {
          const status = useLiveRendererStatus();
          return <output id="renderer">{status.label}</output>;
        }
        createRoot(el("status")).render(<Status />);
        function render(options) {
          flushSync(() => preview.render(
            <Glass className="lens" {...options}><input data-glass-target /></Glass>
          ));
        }
        const svelte = mount(Probe, {target: el("svelte")});
        Object.assign(window, { render, board, svelte, reportWebGPUFailure });
        render({});
      `,
    },
    jsx: "automatic",
    plugins: [{
      name: "svelte-proof",
      setup(builder) {
        builder.onResolve({ filter: /^svelte-probe$/ }, () => ({
          path: path.join(root, "Probe.svelte"),
        }));
        builder.onLoad({ filter: /\.svelte$/ }, ({ path: filename }) => ({
          contents: compile(filename === path.join(root, "Probe.svelte") ? probe : read(filename), {
            filename, generate: "client",
          }).js.code,
          loader: "js",
        }));
      },
    }],
    bundle: true,
    format: "iife",
    write: false,
  });
  return outputFiles[0].text;
}

async function measure(page, id, x = 150, y = 90) {
  return page.evaluate(async ({ id, x, y }) => {
    const host = document.getElementById(id);
    const output = host.querySelector("canvas[aria-hidden=true]");
    const rect = output.getBoundingClientRect();
    const target = host.querySelector("[data-glass-target]");
    target.dispatchEvent(new PointerEvent("pointermove", {
      bubbles: true,
      clientX: rect.left + x * rect.width / output.clientWidth,
      clientY: rect.top + y * rect.height / output.clientHeight,
    }));
    await new Promise(requestAnimationFrame);
    const gl = output.getContext("webgl2");
    const program = gl.getParameter(gl.CURRENT_PROGRAM);
    if (!program) throw new Error(`Glass did not draw a frame in ${id}`);
    const readUniform = (name) => gl.getUniform(program, gl.getUniformLocation(program, name));
    return {
      half: [...readUniform("uHalf")].map((v) => Math.round(v * 100) / 100),
      center: [...readUniform("uCenter")],
      ior: Math.round(readUniform("uIor") * 100) / 100,
      blur: Math.round(readUniform("uBlur") * 100) / 100,
    };
  }, { id, x, y });
}

test("live Effects in Chromium", async (t) => {
  const fixture = await bundleFixture();
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_EXECUTABLE,
    channel: process.env.CHROME_CHANNEL,
    args: [
      "--disable-blink-features=CanvasDrawElement",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 920 },
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("http://localhost/effects", (route) => route.fulfill({
    contentType: "text/html",
    body: `<!doctype html>
      <style>.lens { width:400px; height:300px } body { margin:0 }</style>
      <div id="viewport"><div id="world"><div id="react"></div></div></div>
      <div id="svelte"></div><div id="status"></div>
      <div class="canvas-theme-dark"></div><div class="canvas-theme-light"></div>`,
  }));
  await page.goto("http://localhost/effects");
  await page.addStyleTag({ content: read("src/app/globals.css").replace(/^@import .*$/gm, "") });
  await page.addScriptTag({ content: fixture });
  await page.waitForFunction(() => document.getElementById("renderer") &&
    document.querySelectorAll("[data-glass-target]").length === 2);
  await t.test("Glass keeps the same local pointer when Camera changes at five zoom levels", async () => {
    for (const zoom of [0.25, 0.5, 1, 2, 4]) {
      await page.evaluate((scale) => window.board.setCamera({
        x: 8 * scale, y: 4 * scale, zoom: scale,
      }), zoom);
      assert.deepEqual((await measure(page, "react")).center, [150, 210], `zoom ${zoom}`);
    }
  });
  await t.test("Glass applies Crystal, Pill, Default, Undo and Redo without resetting form state", async () => {
    await page.evaluate(() => {
      document.querySelector("#react input").value = "draft";
    });
    const presets = EFFECT_TUNING_SCHEMAS.glass.presets;
    for (const [id, half, ior, blur] of [
      ["crystal", [140, 140], 1.8, 0],
      ["pill", [115.6, 68], 1.5, 1.6],
      ["default", [120, 120], 1.5, 0],
      ["pill", [115.6, 68], 1.5, 1.6],
      ["default", [120, 120], 1.5, 0],
    ]) {
      await page.evaluate((values) => window.render(values), presets.find((p) => p.id === id).values);
      const actual = await measure(page, "react");
      assert.deepEqual(actual.half, half, id);
      assert.equal(actual.ior, ior, id);
      assert.equal(actual.blur, blur, id);
      assert.equal(await page.locator("#react input").inputValue(), "draft", id);
    }
  });
  await t.test("mounted Svelte Glass observes props after its asynchronous initialization", async () => {
    assert.deepEqual((await measure(page, "svelte")).half, [80, 80]);
    await page.evaluate(() => window.svelte.change(150));
    assert.deepEqual((await measure(page, "svelte")).half, [150, 150]);
  });
  await t.test("blur and hidden document cancel Space and pan", async () => {
    for (const signal of ["blur", "visibilitychange"]) {
      const result = await page.evaluate((type) => {
        const board = window.board;
        window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }));
        board.startPan(20, 20);
        const started = board.isSpacePanning();
        const before = board.getCamera();
        if (type === "blur") window.dispatchEvent(new Event("blur"));
        else {
          Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
          document.dispatchEvent(new Event("visibilitychange"));
          delete document.visibilityState;
          document.dispatchEvent(new Event("visibilitychange"));
        }
        window.dispatchEvent(new MouseEvent("mousemove", { clientX: 200, clientY: 200 }));
        return { started, active: board.isSpacePanning(), before, after: board.getCamera() };
      }, signal);
      assert.equal(result.started, true, signal);
      assert.equal(result.active, false, signal);
      assert.deepEqual(result.after, result.before, signal);
    }
  });
  await t.test("light and dark Artboards retain their tokens under either root theme", async () => {
    const samples = await page.evaluate(() => {
      const tokens = ["--background", "--destructive", "--surface-inset", "--surface-hover",
        "--surface-floating", "--surface-bar", "--shadow-float", "--shadow-panel", "--shadow-popover"];
      const values = (element) => tokens.map((name) => getComputedStyle(element).getPropertyValue(name));
      return ["light", "dark"].map((theme) => {
        document.documentElement.className = theme;
        return {
          root: values(document.documentElement),
          light: values(document.querySelector(".canvas-theme-light")),
          dark: values(document.querySelector(".canvas-theme-dark")),
        };
      });
    });
    const [light, dark] = samples;
    assert.notDeepEqual(light.root, dark.root);
    for (const sample of samples) {
      assert.deepEqual(sample.light, light.root);
      assert.deepEqual(sample.dark, dark.root);
    }
  });
  await t.test("unavailable WebGPU previews fall back without changing the saved preference", async () => {
    await page.evaluate(() => {
      window.reportWebGPUFailure();
      localStorage.setItem("canvasui:renderer", "webgpu");
      window.dispatchEvent(new Event("canvasui:pref"));
    });
    await page.waitForFunction(() => document.getElementById("renderer").textContent === "WebGL · fallback");
    assert.equal(await page.evaluate(() => localStorage.getItem("canvasui:renderer")), "webgpu");
  });
  assert.deepEqual(errors, []);
});

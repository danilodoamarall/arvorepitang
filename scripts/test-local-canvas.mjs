#!/usr/bin/env node
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { chromium } from "playwright";
import { startCanvas } from "./serve-canvas.mjs";

test("An unrelated server keeps its port and is never mistaken for Canvas", async (t) => {
  const other = createServer((req, res) => res.end("other app"));
  other.listen(0, "127.0.0.1");
  await once(other, "listening");
  t.after(() => other.close());
  const { port } = other.address();
  await assert.rejects(startCanvas(port), /ocupada/);
  const response = await fetch("http://127.0.0.1:" + port);
  assert.equal(await response.text(), "other app");
});

test("Local Canvas serves 42 screens, reuses its port and preserves edits across a restart", async (t) => {
  let app = await startCanvas(0);
  t.after(() => app.close());
  const port = app.port;
  const origin = "http://localhost:" + port;
  assert.equal((await startCanvas(port)).reused, true);
  const catalog = JSON.parse(
    readFileSync("src/canvas-screens/devl-catalog.json", "utf8"),
  );
  assert.equal(new Set(catalog.map(({ slug }) => slug)).size, 42);
  for (const { slug } of catalog) {
    for (const [path, mime] of [
      ["/devl/" + slug + ".html", "text/html"],
      ["/devl/" + slug + ".js", "text/javascript"],
      ["/devl-thumbs/" + slug + ".webp", "image/webp"],
    ]) {
      const response = await fetch(origin + path);
      assert.equal(response.status, 200, path);
      assert.equal(
        response.headers.get("content-type").split(";")[0],
        mime,
        path,
      );
      assert.ok((await response.arrayBuffer()).byteLength > 0, path);
    }
  }
  for (const path of [
    "/package.json",
    "/src/app/canvas/page.tsx",
    "/%ZZ",
    "/api/canvas-session",
  ]) {
    assert.equal((await fetch(origin + path)).status, 404);
  }
  assert.equal(
    (await fetch(origin + "/canvas", { method: "POST" })).status,
    405,
  );
  assert.equal(
    (await fetch(origin + "/canvas", { method: "HEAD" })).status,
    200,
  );
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === origin
      ? route.continue()
      : route.abort(),
  );
  const ready = async () =>
    page.locator('[data-studio-ready="true"]').waitFor();
  await page.goto(origin + "/canvas/devl", { waitUntil: "domcontentloaded" });
  await ready();
  assert.equal(await page.locator('[data-node-kind="artboard"]').count(), 42);
  const picker = page.getByLabel("Devl screens");
  assert.equal(await picker.locator("optgroup option").count(), 42);
  await picker.selectOption("devl-sign-in");
  const heading = page
    .locator('[data-node-id="devl-sign-in"]')
    .frameLocator("iframe")
    .locator("h1");
  await heading.waitFor();
  const x = page
    .locator("aside.surface-panel")
    .getByRole("textbox", { name: "X", exact: true });
  await x.fill("327");
  await x.press("Enter");
  await page.waitForFunction(
    () =>
      JSON.parse(localStorage.getItem("canvasui.studio.devl.v1"))
        ?.artboardOverrides?.["devl-sign-in"]?.x === 327,
  );
  await app.close();
  app = await startCanvas(port);
  assert.equal(app.reused, false);
  await page.reload({ waitUntil: "domcontentloaded" });
  await ready();
  await picker.selectOption("devl-sign-in");
  await heading.waitFor();
  assert.equal(await x.inputValue(), "327");
  await page.getByRole("link", { name: "My canvas" }).click();
  await page.waitForURL(origin + "/canvas");
  await page.locator('[data-node-id="hero-studio"]').waitFor();
  assert.deepEqual(errors, []);
});

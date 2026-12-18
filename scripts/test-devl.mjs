#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const catalog = JSON.parse(
  fs.readFileSync("src/canvas-screens/devl-catalog.json", "utf8"),
);
assert.equal(catalog.length, 42);
assert.equal(new Set(catalog.map((item) => item.slug)).size, 42);
const compare = process.argv.includes("--compare");
const thumbnails = process.argv.includes("--thumbnails");
const sharp = compare || thumbnails ? (await import("sharp")).default : null;
const directory = process.env.DEVL_QA;
if (thumbnails) fs.mkdirSync("public/devl-thumbs", { recursive: true });
const browser = await chromium.launch();
const results = [];
const queue = [...catalog];
if (!compare && !thumbnails) {
  for (const { slug } of catalog) {
    assert.ok(fs.statSync("public/devl-thumbs/" + slug + ".webp").size > 0);
    const file = "src/registry/items/" + slug + "/" + slug + ".tsx";
    assert.equal(
      fs.readFileSync("public/devl/source/" + file + ".txt", "utf8"),
      fs.readFileSync("vendor/devl/" + file, "utf8"),
    );
  }
}
async function render(slug, remote = false) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    colorScheme: "light",
    reducedMotion: "reduce",
    locale: "en-US",
    timezoneId: "UTC",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    if (!remote)
      await page.route("**/*", (route) => {
        const url = new URL(route.request().url());
        if (
          url.origin !== "http://localhost:41877" ||
          !/^\/devl\/[a-zA-Z0-9_.-]+$/.test(url.pathname)
        )
          return route.abort();
        return route.fulfill({ path: path.resolve("public" + url.pathname) });
      });
    const response = await page.goto(
      remote
        ? "https://devl.dev/preview/" + slug + "?theme=light"
        : "http://localhost:41877/devl/" + slug + ".html",
      { waitUntil: "domcontentloaded" },
    );
    assert.equal(response.status(), 200);
    await page.locator("main > *").first().waitFor({ timeout: 14000 });
    await page.evaluate(() => document.fonts.ready);
    if (compare || thumbnails) await page.waitForTimeout(3000);
    const text = await page.locator("body > main").innerText();
    assert.ok(text.trim().length > 8, slug + " has no content");
    const screenshot =
      compare || thumbnails
        ? await page.screenshot({ animations: "disabled" })
        : null;
    if (!remote) {
      assert.deepEqual(
        errors,
        [],
        slug + " runtime errors: " + errors.join(" "),
      );
      await page.setViewportSize({ width: 390, height: 780 });
      await page.evaluate(
        () =>
          new Promise((done) =>
            requestAnimationFrame(() => requestAnimationFrame(done)),
          ),
      );
      assert.ok(
        (await page.locator("body > main").innerText()).trim().length > 5,
        slug + " mobile",
      );
      assert.deepEqual(errors, []);
    }
    if (directory && screenshot)
      fs.writeFileSync(
        path.join(directory, slug + (remote ? "-remote" : "-local") + ".png"),
        screenshot,
      );
    return { text, screenshot };
  } finally {
    await page.close();
  }
}
async function worker() {
  while (queue.length) {
    const { slug } = queue.shift();
    const item = { slug };
    try {
      const local = await render(slug);
      if (thumbnails)
        await sharp(local.screenshot)
          .resize(640)
          .webp({ quality: 86 })
          .toFile("public/devl-thumbs/" + slug + ".webp");
      if (compare) {
        const remote = await render(slug, true);
        const raw = (buf) => sharp(buf).removeAlpha().raw().toBuffer();
        const [a, b] = await Promise.all([
          raw(local.screenshot),
          raw(remote.screenshot),
        ]);
        let diff = 0;
        for (let i = 0; i < a.length; i += 3)
          if (
            Math.max(
              Math.abs(a[i] - b[i]),
              Math.abs(a[i + 1] - b[i + 1]),
              Math.abs(a[i + 2] - b[i + 2]),
            ) > 10
          )
            diff++;
        item.differentPixels = diff;
        item.percent = Number(((100 * diff) / (1280 * 800)).toFixed(4));
        item.sameText = local.text === remote.text;
      }
    } catch (error) {
      item.error = String(error).slice(0, 320);
      process.exitCode = 1;
    }
    results.push(item);
    console.error(JSON.stringify(item));
  }
}
try {
  await Promise.all([worker(), worker()]);
} finally {
  await browser.close();
}
if (directory)
  fs.writeFileSync(
    path.join(directory, "results.json"),
    JSON.stringify(results, null, 2),
  );
console.log(
  JSON.stringify(
    results.sort((a, b) => a.slug.localeCompare(b.slug)),
    null,
    2,
  ),
);

import assert from "node:assert/strict";
import { stat } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

// Exercise the real static release. No server, production origin, profile,
// extension or API key is required. All external traffic is denied.
const origin = "http://localhost:41877";
const out = resolve("out");
const storageKey = "canvasui.studio.v1";
let browser;
before(async () => {
  await stat(resolve(out, "canvas.html"));
  browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
});
after(async () => {
  await browser?.close();
});

function scenario(name, run, setup) {
  test(name, { timeout: 180000 }, async () => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 960 },
      reducedMotion: "reduce",
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const errors = [];
    const intercept = async (context) => {
      context.on("page", (page) => {
        page.setDefaultTimeout(30000);
        page.on("pageerror", (err) => errors.push(err.message));
      });
      await context.route("**/*", async (route) => {
        const url = new URL(route.request().url());
        if (url.origin !== origin) return route.abort();
        const path = decodeURIComponent(url.pathname);
        const file = resolve(
          out,
          path === "/canvas" || path === "/canvas/devl"
            ? "." + path + ".html"
            : "." + path,
        );
        if (
          !file.startsWith(out + sep) ||
          !(await stat(file).catch(() => null))?.isFile()
        ) {
          return route.fulfill({ status: 404 });
        }
        return route.fulfill({ path: file });
      });
    };
    await intercept(context);
    const open = async (query = "") => {
      const page = await context.newPage();
      await page.goto(origin + "/canvas" + query, {
        waitUntil: "domcontentloaded",
      });
      await ready(page);
      return page;
    };
    try {
      if (setup) await context.addInitScript(setup, storageKey);
      const page = await open();
      await run(page, open, intercept);
      assert.deepEqual(errors, [], "No uncaught browser errors");
    } finally {
      await context.close();
    }
  });
}

const ready = (page) => page.locator('[data-studio-ready="true"]').waitFor();
const button = (root, name) => root.getByRole("button", { name, exact: true });
const layer = (page, id) => page.locator('[data-layer-id="' + id + '"]');
const node = (page, id) => page.locator('[data-node-id="' + id + '"]');
const field = (page, name) =>
  page
    .locator("aside.surface-panel")
    .getByRole("textbox", { name, exact: true });
const images = (page) => page.locator('[data-node-kind="shape"] img');
const saved = (page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey);
async function menu(page, name) {
  await page
    .getByRole("menu", { name: "More canvas actions" })
    .waitFor({ state: "hidden" });
  await button(page, "More actions").click();
  await page.getByRole("menuitem", { name }).click();
}
async function select(page, id) {
  const target = layer(page, id).locator("button[aria-pressed]");
  await target.focus();
  await page.keyboard.press("Enter");
  await layer(page, id).locator('[aria-pressed="true"]').waitFor();
}
async function edit(page, name, value) {
  const input = field(page, name);
  await input.fill(String(value));
  await input.press("Enter");
  assert.equal(await input.inputValue(), String(value));
}
async function expectImageCount(page, n) {
  await page.waitForFunction((count) => {
    const images = document.querySelectorAll('[data-node-kind="shape"] img');
    return (
      images.length === count &&
      Array.from(images).every((img) => img.complete && img.naturalWidth > 0)
    );
  }, n);
}
function fixture(name, width) {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    width +
    '" height="31"><title>' +
    name +
    '</title><rect width="10" height="10"/></svg>';
  return {
    name: name + ".svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from(svg),
  };
}

scenario(
  "W01 W02 W06 — a key belongs to its slider and 60 samples undo as one gesture",
  async (page) => {
    await select(page, "metrics-card");
    const slider = page.getByRole("slider", { name: "Trail length" });
    const value = () => slider.getAttribute("aria-valuenow");
    const initial = await value();
    await slider.press("ArrowRight");
    assert.notEqual(await value(), initial);
    assert.equal(await field(page, "X").inputValue(), "1710");
    await button(page, "Undo").click();
    assert.equal(await value(), initial);
    await edit(page, "X", 1777);
    await slider.scrollIntoViewIfNeeded();
    const { x, y, width, height } = await slider.boundingBox();
    await page.mouse.move(x + width * 0.1, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + width * 0.8, y + height / 2, { steps: 60 });
    assert.notEqual(await value(), initial);
    const beforeRelease = await saved(page);
    assert.equal(
      beforeRelease.artboardOverrides["metrics-card"].effectProps,
      undefined,
    );
    await page.mouse.up();
    assert.notEqual(await value(), initial);
    await button(page, "Undo").click();
    assert.equal(await value(), initial);
    assert.equal(await field(page, "X").inputValue(), "1777");
    await button(page, "Undo").click();
    assert.equal(await field(page, "X").inputValue(), "1710");
    await button(page, "Redo").click();
    assert.equal(await field(page, "X").inputValue(), "1777");
  },
);

scenario(
  "W03 — Delete and Undo during a drag cannot resurrect a Mirror on release",
  async (page) => {
    await button(page, "+ Dark Mirror").click();
    const mirror = page.locator('[data-node-id*="-mirror-"]');
    await mirror.waitFor();
    const startDrag = async () => {
      await page.keyboard.press("Shift+2");
      await page.waitForFunction(() => {
        const r = document
          .querySelector('[data-node-id*="-mirror-"]')
          .getBoundingClientRect();
        return r.x > 0 && r.x + r.width / 2 < innerWidth - 350;
      });
      await mirror.hover();
      const { x, y, width, height } = await mirror.boundingBox();
      await page.mouse.down();
      await page.mouse.move(x + width / 2 + 64, y + height / 2 + 24, {
        steps: 4,
      });
    };
    await startDrag();
    await page.keyboard.press("Delete");
    await mirror.waitFor({ state: "detached" });
    await page.mouse.up();
    assert.equal(await mirror.count(), 0);
    await button(page, "Undo").click();
    await mirror.waitFor();
    await select(page, await mirror.getAttribute("data-node-id"));
    await startDrag();
    await page.keyboard.press("Control+z");
    await page.mouse.up();
    await mirror.waitFor({ state: "detached" });
    assert.equal((await saved(page)).mirrors.length, 0);
  },
);

scenario(
  "W04 W05 W08 — Hide exits Live, Space activates the grid, Lock covers all geometry",
  async (page) => {
    await select(page, "metrics-card");
    const row = layer(page, "metrics-card");
    await button(row, "Lock").click();
    assert.equal(await field(page, "W").isDisabled(), true);
    assert.equal(
      await page
        .locator("aside fieldset")
        .getByText("Tablet", { exact: true })
        .isDisabled(),
      true,
    );
    await button(row, "Unlock").click();
    await edit(page, "W", 601);
    await button(row, "Lock").click();
    await menu(page, "Reset layout");
    assert.equal(await field(page, "W").inputValue(), "601");
    await button(page.locator("aside.surface-panel"), "Interact").click();
    await page.locator('[data-canvas-interact="true"]').waitFor();
    await button(row, "Hide").click();
    assert.equal(
      await page.locator('[data-canvas-interact="true"]').count(),
      0,
    );
    const grid = button(page, "Toggle layout grid");
    await page.keyboard.press("g");
    assert.equal(await grid.getAttribute("aria-pressed"), "true");
    await grid.press("Space");
    assert.equal(await grid.getAttribute("aria-pressed"), "false");
  },
);

scenario(
  "W07 W09 — only Live accepts focus and a Live field works under Hand",
  async (page) => {
    await select(page, "auth-glass");
    await page.keyboard.press("Shift+2");
    const email = node(page, "auth-glass").locator('input[type="email"]');
    await email.waitFor();
    await email.evaluate((el) => el.focus());
    assert.equal(
      await email.evaluate((el) => el === document.activeElement),
      false,
    );
    await button(page, "Hand").click();
    await button(page.locator("aside.surface-panel"), "Interact").click();
    await email.click();
    assert.equal(
      await email.evaluate((el) => el === document.activeElement),
      true,
    );
    await page.keyboard.press("Control+a");
    await page.keyboard.type("reader@example.test");
    assert.equal(await email.inputValue(), "reader@example.test");
  },
);

scenario(
  "F02 F03 — concurrent images, duplicates, second tab, Undo and reload preserve exact bytes",
  async (page, open) => {
    const files = [fixture("North", 47), fixture("South", 83)];
    await page.locator('input[type="file"]').setInputFiles(files);
    await expectImageCount(page, 2);
    const validate = async () => {
      const actual = await images(page).evaluateAll(async (elements) =>
        Promise.all(
          elements.map(async (img) => ({
            name: img.alt,
            width: img.naturalWidth,
            source: await (await fetch(img.src)).text(),
          })),
        ),
      );
      assert.deepEqual(
        actual.sort((a, b) => a.width - b.width),
        files.map((file, index) => ({
          name: file.name.slice(0, -4),
          width: index === 0 ? 47 : 83,
          source: file.buffer.toString(),
        })),
      );
      const doc = await saved(page);
      assert.equal(new Set(doc.shapes.map((s) => s.assetId)).size, 2);
      assert.ok(doc.shapes.every((s) => s.assetId && !s.imageSrc));
    };
    await validate();
    await page.reload();
    await ready(page);
    await expectImageCount(page, 2);
    await validate();
    await select(page, (await saved(page)).shapes[0].id);
    await page.keyboard.press("Control+d");
    await expectImageCount(page, 3);
    await page.keyboard.press("Delete");
    await expectImageCount(page, 2);
    await menu(page, "Clear unlocked shapes");
    await expectImageCount(page, 0);
    const other = await open();
    await other.waitForFunction(async () => {
      const locks = await navigator.locks.query();
      return (
        locks.held.filter(
          (l) => l.name.endsWith(":session") && l.mode === "shared",
        ).length === 2
      );
    });
    await other.close();
    await button(page, "Undo").click();
    await expectImageCount(page, 2);
    await page.reload();
    await ready(page);
    await expectImageCount(page, 2);
    await validate();
  },
);

scenario(
  "F12 — Reset workspace invalidates a pending upload and removes its uncommitted bytes",
  async (page) => {
    await page
      .locator('input[type="file"]')
      .setInputFiles(fixture("Interrupted", 57));
    await page.waitForFunction(() => typeof window.resumeDecode === "function");
    page.once("dialog", (dialog) => dialog.accept());
    await menu(page, "Reset workspace");
    await page.evaluate(() => window.resumeDecode());
    await page.waitForFunction(async () => {
      const db = await new Promise((resolve) => {
        const req = indexedDB.open("canvas-studio-assets-v1");
        req.onsuccess = () => resolve(req.result);
      });
      const count = await new Promise((resolve) => {
        const req = db.transaction("blobs").objectStore("blobs").count();
        req.onsuccess = () => resolve(req.result);
      });
      db.close();
      return count === 0;
    });
    assert.equal(await images(page).count(), 0);
    assert.deepEqual((await saved(page)).shapes, []);
  },
  () => {
    const decode = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = async function () {
      if (this.src.startsWith("blob:"))
        await new Promise((resolve) => {
          window.resumeDecode = resolve;
        });
      return decode.call(this);
    };
  },
);

scenario(
  "F15 — incompatible or malformed documents survive local edits byte for byte",
  async (page) => {
    for (const raw of ['{"version":99,"future":"keep"}', "{oops"]) {
      await page.evaluate(
        ([key, raw]) => localStorage.setItem(key, raw),
        [storageKey, raw],
      );
      await page.reload();
      await ready(page);
      await page.getByRole("status").filter({ hasText: "protected" }).waitFor();
      await edit(page, "X", 205);
      assert.equal(
        await page.evaluate((key) => localStorage.getItem(key), storageKey),
        raw,
      );
    }
  },
);

scenario(
  "F15 — a stale tab cannot silently overwrite a newer save",
  async (page, open) => {
    const other = await open();
    await edit(page, "X", 177);
    await page.waitForFunction(
      (key) => localStorage.getItem(key) !== null,
      storageKey,
    );
    await edit(other, "X", 299);
    await other
      .getByRole("status")
      .filter({ hasText: "another tab" })
      .waitFor();
    assert.equal((await saved(other)).artboardOverrides["hero-studio"].x, 177);
  },
);

scenario(
  "F02 F15 — storage denial keeps edits usable and reports what cannot be saved",
  async (page) => {
    await edit(page, "X", 330);
    await page.getByRole("status").filter({ hasText: "quota" }).waitFor();
    await page
      .locator('input[type="file"]')
      .setInputFiles(fixture("Memory", 60));
    await expectImageCount(page, 1);
    await page
      .getByRole("status")
      .filter({ hasText: "session only" })
      .waitFor();
    assert.equal(await saved(page), null);
  },
  (key) => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === key) throw new DOMException("Full", "QuotaExceededError");
      return write.call(this, k, v);
    };
    Object.defineProperty(window, "indexedDB", { value: undefined });
  },
);

scenario(
  "Handoff — resolved context, local view link and actual React source agree",
  async (page, open) => {
    await select(page, "metrics-card");
    await edit(page, "W", 520);
    await menu(page, "Copy agent context");
    await page.getByText(/Agent context copied/).waitFor();
    const info = JSON.parse(
      await page.evaluate(() => navigator.clipboard.readText()),
    );
    assert.equal(info.selectedId, "metrics-card");
    const card = info.nodes.find((n) => n.id === info.selectedId);
    assert.equal(card.width, 520);
    assert.equal(card.effectSlug, "liquid");
    assert.equal(card.sourceId, "metrics-card");
    assert.ok(info.flows.some((f) => f.toId === "metrics-card"));
    await page
      .locator("aside.surface-panel")
      .getByText("Inspect", { exact: true })
      .click();
    await page.evaluate(() =>
      history.replaceState(null, "", "/canvas?temporary=private#draft"),
    );
    await button(page, "Copy view link").click();
    await page
      .getByText(/View link copied.*edits and images stay local/i)
      .waitFor();
    await page.waitForURL(/tab=inspect/);
    const link = new URL(
      await page.evaluate(() => navigator.clipboard.readText()),
    );
    assert.equal(link.hash, "");
    assert.equal(link.searchParams.get("node"), info.selectedId);
    assert.deepEqual([...link.searchParams.keys()].sort(), ["node", "tab"]);
    const recipient = await open(link.search);
    await recipient
      .locator("aside.surface-panel")
      .getByText("Full Source", { exact: true })
      .click();
    await recipient
      .locator("aside.surface-panel")
      .getByText(/screens\/metrics-card\.tsx/)
      .waitFor();
    assert.match(
      await recipient.locator("aside.surface-panel").innerText(),
      /MetricsCardScreen/,
    );
  },
);

scenario(
  "F03 — new uploads wait for maintenance before acquiring a shared asset session",
  async (page) => {
    await page.waitForFunction(
      () => typeof window.resumeAssetSession === "function",
    );
    await page
      .locator('input[type="file"]')
      .setInputFiles(fixture("Queued", 42));
    assert.equal(await page.evaluate(() => window.studioBlobWrites), 0);
    assert.equal(await images(page).count(), 0);
    await page.evaluate(() => window.resumeAssetSession());
    await expectImageCount(page, 1);
    assert.equal(await page.evaluate(() => window.studioBlobWrites), 1);
    await page.reload();
    await ready(page);
    await page.waitForFunction(
      () => typeof window.resumeAssetSession === "function",
    );
    await page.evaluate(() => window.resumeAssetSession());
    await expectImageCount(page, 1);
    assert.equal(await images(page).getAttribute("alt"), "Queued");
  },
  () => {
    // Playwright also installs context scripts in a transient about:blank.
    if (location.protocol !== "http:") return;
    const request = navigator.locks.request.bind(navigator.locks);
    navigator.locks.request = (name, options, callback) => {
      if (
        name !== "canvas-studio-assets-v1:session" ||
        options.mode !== "shared"
      ) {
        return request(name, options, callback);
      }
      return request(name, options, async (lock) => {
        await new Promise((resolve) => {
          window.resumeAssetSession = resolve;
        });
        return callback(lock);
      });
    };
    window.studioBlobWrites = 0;
    const add = IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add = function (...args) {
      if (this.name === "blobs") window.studioBlobWrites++;
      return add.apply(this, args);
    };
  },
);

scenario(
  "W02 W06 — typing a label in the Inspector is one edit with a keyboard path back",
  async (page) => {
    await select(page, "text-1");
    await edit(page, "X", 307);
    const input = page.getByRole("textbox", { name: "Text content" });
    await input.focus();
    await input.press("Control+a");
    const text =
      "This label is long enough to consume an entire history when saved per key.";
    await input.pressSequentially(text);
    await input.press("Enter");
    assert.equal(await node(page, "text-1").innerText(), text);
    await button(page, "Undo").click();
    assert.equal(await input.inputValue(), "Original");
    assert.equal(await field(page, "X").inputValue(), "307");
    await button(page, "Undo").click();
    assert.equal(await field(page, "X").inputValue(), "40");
  },
  (key) => {
    if (location.protocol !== "http:") return;
    localStorage.setItem(
      key,
      JSON.stringify({
        version: 2,
        artboardOverrides: {},
        mirrors: [],
        pins: [],
        flows: [],
        shapes: [
          {
            id: "text-1",
            type: "text",
            kind: "shape",
            name: "Label",
            text: "Original",
            x: 40,
            y: 130,
            width: 640,
            height: 48,
            fill: "#999999",
            opacity: 100,
            visible: true,
            locked: false,
          },
        ],
      }),
    );
  },
);

scenario(
  "Canvas editing — paste editable text and SVG, duplicate a linked screen and keep the original",
  async (page) => {
    assert.equal(await button(page, "Connect MCP").count(), 0);
    await select(page, "hero-studio");
    await edit(page, "W", 842);
    await page.keyboard.press("Control+d");
    const copy = page.locator('[data-node-id^="hero-studio-mirror-copy-"]');
    await copy.waitFor();
    assert.equal(await field(page, "W").inputValue(), "842");
    await edit(page, "W", 722);
    assert.equal(
      await node(page, "hero-studio").evaluate((el) => el.style.width),
      "842px",
    );
    await button(page, "Undo").click();
    assert.equal(await copy.evaluate((el) => el.style.width), "842px");
    await button(page, "Undo").click();
    await copy.waitFor({ state: "detached" });
    await page.evaluate(() => navigator.clipboard.writeText("Canvas note"));
    await page.keyboard.press("Control+v");
    const text = page
      .locator('[data-node-kind="shape"]')
      .filter({ hasText: "Canvas note" });
    await text.waitFor();
    await page.keyboard.press("Control+c");
    await page.keyboard.press("Control+v");
    await text.nth(1).waitFor();
    const input = page.getByRole("textbox", { name: "Text content" });
    await input.focus();
    await input.press("Control+a");
    await page.evaluate(() => navigator.clipboard.writeText("Updated label"));
    await input.press("Control+v");
    await input.press("Enter");
    assert.equal(await text.count(), 1);
    assert.equal(await page.locator('[data-node-kind="shape"]').count(), 2);
    await page.evaluate(
      (svg) => navigator.clipboard.writeText(svg),
      fixture("Vector", 71).buffer.toString(),
    );
    await page.keyboard.press("Control+v");
    await expectImageCount(page, 1);
    assert.equal(await images(page).evaluate((img) => img.naturalWidth), 71);
    await page.reload();
    await ready(page);
    await expectImageCount(page, 1);
    assert.equal(await page.locator('[data-node-kind="shape"]').count(), 3);
  },
);

scenario(
  "Canvas editing — click to type on an existing screen and drag a local image onto it",
  async (page) => {
    const hero = node(page, "hero-studio");
    await button(page, "Text").click();
    const r = await hero.boundingBox();
    await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
    const inline = page.locator("[data-inline-editor]");
    await inline.fill("Design note");
    await inline.press("Enter");
    const shape = page.locator('[data-node-kind="shape"]');
    assert.equal(await shape.innerText(), "Design note");
    await hero.evaluate((el, svg) => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(
        new File([svg], "OnBoard.svg", { type: "image/svg+xml" }),
      );
      const rect = el.getBoundingClientRect();
      el.dispatchEvent(
        new DragEvent("drop", {
          dataTransfer,
          bubbles: true,
          cancelable: true,
          clientX: rect.x + rect.width / 2,
          clientY: rect.y + rect.height / 2,
        }),
      );
    }, fixture("Drop", 50).buffer.toString());
    await expectImageCount(page, 1);
    const img = await images(page).boundingBox();
    assert.ok(Math.abs(img.x + img.width / 2 - (r.x + r.width / 2)) < 2);
    await button(page, "Undo").click();
    await expectImageCount(page, 0);
    assert.equal(await shape.innerText(), "Design note");
  },
);

scenario(
  "Canvas files — deduplicate real images, reject invalid input and restore in one undoable step",
  async (page) => {
    const file = fixture("Portable", 91);
    await page.locator('input[type="file"]').setInputFiles(file);
    await expectImageCount(page, 1);
    await page.keyboard.press("Control+d");
    await expectImageCount(page, 2);
    await select(page, "hero-studio");
    await edit(page, "X", 222);
    const published = page.waitForEvent("download");
    await menu(page, "Save a copy");
    const download = await published;
    const parts = [];
    for await (const part of await download.createReadStream())
      parts.push(part);
    const raw = Buffer.concat(parts);
    const archive = JSON.parse(raw.toString());
    assert.equal(archive.assets.length, 1);
    assert.equal(archive.format, "canvasui.workspace.v2");
    assert.equal(archive.collection, "default");
    assert.ok(archive.screens.includes("hero-studio"));
    assert.doesNotMatch(raw.toString(), /blob:/);
    const oldId = (await saved(page)).shapes[0].assetId;
    page.once("dialog", (dialog) => dialog.dismiss());
    await menu(page, "Reset workspace");
    await expectImageCount(page, 2);
    page.once("dialog", (dialog) => dialog.accept());
    await menu(page, "Reset workspace");
    await expectImageCount(page, 0);
    async function open(buffer) {
      const chooser = page.waitForEvent("filechooser");
      await menu(page, "Open canvas");
      await (
        await chooser
      ).setFiles({
        name: "copy.canvas.json",
        mimeType: "application/json",
        buffer,
      });
    }
    await open(Buffer.from(JSON.stringify({ ...archive, assets: [] })));
    await page
      .getByRole("status")
      .filter({ hasText: "Workspace unchanged" })
      .waitFor();
    await expectImageCount(page, 0);
    await open(Buffer.from(JSON.stringify({ ...archive, collection: "devl" })));
    await page
      .getByRole("status")
      .filter({ hasText: "different collection" })
      .waitFor();
    await expectImageCount(page, 0);
    const missing = structuredClone(archive);
    missing.document.pins.push({
      id: "pin-missing",
      artboardId: "missing-project",
      rx: 0.5,
      ry: 0.5,
      note: "missing",
      resolved: false,
    });
    await open(Buffer.from(JSON.stringify(missing)));
    await page
      .getByRole("status")
      .filter({ hasText: "missing from" })
      .waitFor();
    await expectImageCount(page, 0);
    await button(page, "Dismiss notice").click();
    const brokenFlow = structuredClone(archive);
    brokenFlow.document.flows[0].toId = "missing-board";
    await open(Buffer.from(JSON.stringify(brokenFlow)));
    await page
      .getByRole("status")
      .filter({ hasText: "missing from" })
      .waitFor();
    await expectImageCount(page, 0);
    const legacy = { ...archive, format: "canvasui.workspace.v1" };
    delete legacy.collection;
    delete legacy.screens;
    const beforeQuota = await saved(page);
    await page.evaluate((key) => {
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k === key) {
          Storage.prototype.setItem = write;
          throw new DOMException("Full", "QuotaExceededError");
        }
        return write.call(this, k, v);
      };
    }, storageKey);
    await open(raw);
    await page
      .getByRole("status")
      .filter({ hasText: "recovery copy" })
      .waitFor();
    assert.deepEqual(await saved(page), beforeQuota);
    await expectImageCount(page, 0);
    await open(Buffer.from(JSON.stringify(legacy)));
    await expectImageCount(page, 2);
    await button(page, "Undo").click();
    await expectImageCount(page, 0);
    await open(raw);
    await expectImageCount(page, 2);
    assert.equal(
      await node(page, "hero-studio").evaluate((e) => e.style.left),
      "222px",
    );
    const restored = await saved(page);
    assert.notEqual(restored.shapes[0].assetId, oldId);
    assert.equal(restored.previousWorkspace.previousWorkspace, undefined);
    assert.equal(restored.shapes[0].assetId, restored.shapes[1].assetId);
    await button(page, "Undo").click();
    await expectImageCount(page, 0);
    await button(page, "Redo").click();
    await expectImageCount(page, 2);
    await page.reload();
    await ready(page);
    await expectImageCount(page, 2);
    assert.equal(
      await images(page)
        .first()
        .evaluate(async (img) => (await fetch(img.src)).text()),
      file.buffer.toString(),
    );
  },
);

scenario(
  "Inner elements — edit text, style, move, undo and reload without changing siblings",
  async (page) => {
    const hero = node(page, "hero-studio");
    const heading = hero.locator("h1");
    const original = await heading.innerText();
    const sibling = await hero.locator("p").first().innerText();
    await select(page, "hero-studio");
    await page.keyboard.press("Shift+2");
    await button(page.locator("aside"), "Edit elements").click({
      timeout: 5000,
    });
    const box = await heading.boundingBox();
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    await page.mouse.dblclick(x, y);
    const input = page.getByRole("textbox", { name: "Edit text on canvas" });
    await input.fill("Discard this");
    await input.press("Escape");
    assert.equal(await heading.innerText(), original);
    await page.mouse.dblclick(x, y);
    await input.fill("New <em>headline</em>");
    await input.press("Enter");
    assert.equal(await heading.textContent(), "New <em>headline</em>");
    assert.equal(await heading.locator("em").count(), 0);
    const size = page.getByLabel("Font size", { exact: true });
    await size.fill("32");
    await size.press("Enter");
    assert.equal(
      await heading.evaluate((el) => getComputedStyle(el).fontSize),
      "32px",
    );
    assert.match(
      await hero.locator("[data-element-drag]").innerText(),
      /^h1 \u00b7 \d+ \u00d7 \d+$/,
    );
    const color = page.getByLabel("Text color hex", { exact: true });
    await color.fill("#345678");
    await color.press("Enter");
    assert.equal(
      await heading.evaluate((el) => getComputedStyle(el).color),
      "rgb(52, 86, 120)",
    );
    const rect = await heading.boundingBox();
    await page.mouse.move(rect.x + 10, rect.y + 10);
    await page.mouse.down();
    await page.mouse.move(rect.x + 40, rect.y + 25, { steps: 5 });
    await page.mouse.up();
    assert.ok(Math.abs((await heading.boundingBox()).x - rect.x - 30) < 1);
    await button(page, "Undo").click();
    assert.ok(Math.abs((await heading.boundingBox()).x - rect.x) < 1);
    assert.equal(
      await heading.evaluate((el) => getComputedStyle(el).fontSize),
      "32px",
    );
    await button(page, "Done editing").click();
    await page.waitForFunction(
      (key) =>
        JSON.parse(localStorage.getItem(key))?.artboardOverrides["hero-studio"]
          ?.elements?.length,
      storageKey,
    );
    await page.reload();
    await ready(page);
    assert.equal(await heading.textContent(), "New <em>headline</em>");
    assert.equal(await hero.locator("p").first().innerText(), sibling);
    await button(page.locator("aside"), "Edit elements").click();
    // Simulate the screen replacing this node while the editor is open.
    await heading.evaluate((el) => {
      el.firstChild.data = "Updated by the screen";
    });
    await page
      .getByText("1 edit no longer matches this screen.", { exact: true })
      .waitFor();
    assert.equal(await heading.textContent(), "Updated by the screen");
    await heading.evaluate((el, label) => {
      el.firstChild.data = label;
    }, original);
    await page.waitForFunction(
      () =>
        document.querySelector('[data-node-id="hero-studio"] h1')
          .textContent === "New <em>headline</em>",
    );
    await button(page, "Reset all edits").click();
    assert.equal(await heading.innerText(), original);
  },
);

scenario(
  "Inner elements — resize, preserve button icons and isolate duplicate edits",
  async (page) => {
    const hero = node(page, "hero-studio");
    const target = hero.locator("[data-canvas-screen] button").first();
    await select(page, "hero-studio");
    await page.keyboard.press("Shift+2");
    const sidebar = page.locator("aside.surface-panel");
    await button(sidebar, "Edit elements").click();
    const box = await target.boundingBox();
    await page.mouse.click(box.x + 9, box.y + box.height / 2);
    const text = page.getByRole("textbox", { name: "Element text" });
    await text.fill("Try now");
    await text.press("Enter");
    assert.equal(await target.innerText(), "Try now");
    assert.equal(await target.locator("svg").count(), 1);
    const grip = hero.locator("[data-element-resize]");
    const original = await target.boundingBox();
    const corner = await grip.boundingBox();
    const resize = async () => {
      await page.mouse.move(corner.x + 5, corner.y + 5);
      await page.mouse.down();
      await page.mouse.move(corner.x + 35, corner.y + 20, { steps: 4 });
    };
    await resize();
    await page.keyboard.press("Escape");
    await page.mouse.up();
    assert.equal((await target.boundingBox()).width, original.width);
    await resize();
    await page.mouse.up();
    assert.ok(
      Math.abs((await target.boundingBox()).width - original.width - 30) < 1.5,
    );
    await button(page, "Select parent ↑").click();
    assert.ok((await sidebar.locator("code").first().innerText()) === "<div>");
    await button(page, "Done editing").click();
    await page.keyboard.press("Control+d");
    const copy = page.locator('[data-node-id^="hero-studio-mirror-copy-"]');
    const clone = copy.locator("[data-canvas-screen] button").first();
    assert.equal(await clone.innerText(), "Try now");
    await button(sidebar, "Edit elements").click();
    await button(page, "Reset all edits").click();
    assert.equal(await clone.innerText(), "Get started");
    assert.equal(await target.innerText(), "Try now");
  },
);

scenario(
  "Devl collection — 42 screens, independent storage, live frame, local edits and real code",
  async (page) => {
    const before = await saved(page);
    await page.goto(origin + "/canvas/devl", { waitUntil: "domcontentloaded" });
    await ready(page);
    assert.equal(await page.locator('[data-node-kind="artboard"]').count(), 42);
    const picker = page.getByLabel("Devl screens");
    assert.equal(await picker.locator("optgroup").count(), 9);
    assert.equal(await picker.locator("optgroup option").count(), 42);
    await picker.selectOption("devl-sign-in");
    const frame = node(page, "devl-sign-in").frameLocator("iframe");
    const label = frame.locator("h1");
    await label.waitFor();
    const original = await label.innerText();
    const aside = page.locator("aside.surface-panel");
    await button(aside, "Edit elements").click();
    const rect = await label.boundingBox();
    await page.mouse.dblclick(
      rect.x + rect.width / 2,
      rect.y + rect.height / 2,
    );
    const editor = page.getByLabel("Edit text on canvas");
    assert.equal(await editor.inputValue(), original);
    await editor.fill("Welcome to the edited demo");
    await editor.press("Enter");
    assert.equal(await label.innerText(), "Welcome to the edited demo");
    await button(page, "Done editing").click();
    await button(aside, "Interact").click();
    const email = frame.locator('input[type="email"]');
    await email.fill("demo@example.com");
    assert.equal(await email.inputValue(), "demo@example.com");
    await email.press("Escape");
    await button(aside, "Interact").waitFor();
    await page.getByText("Inspect", { exact: true }).first().click();
    await aside.locator("pre").filter({ hasText: "function SignIn" }).waitFor();
    await page.waitForFunction(() =>
      localStorage
        .getItem("canvasui.studio.devl.v1")
        ?.includes("Welcome to the edited demo"),
    );
    await page.reload({ waitUntil: "domcontentloaded" });
    await ready(page);
    await picker.selectOption("devl-sign-in");
    await label.filter({ hasText: "Welcome to the edited demo" }).waitFor();
    await button(page.locator("aside.surface-panel"), "Edit elements").click();
    await button(page, "Reset all edits").click();
    assert.equal(await label.innerText(), original);
    assert.deepEqual(await saved(page), before);
  },
);

scenario(
  "Two profiles — view links stay local, portable files preserve bytes and recovery survives reload",
  async (page, _open, intercept) => {
    const other = await browser.newContext({
      viewport: { width: 1440, height: 960 },
      reducedMotion: "reduce",
    });
    try {
      await intercept(other);
      await select(page, "hero-studio");
      await edit(page, "X", 321);
      await page
        .locator('input[type="file"]')
        .setInputFiles(fixture("Pilot", 91));
      await expectImageCount(page, 1);
      await select(page, "hero-studio");
      await button(page, "Copy view link").click();
      await page.getByText(/View link copied/).waitFor();
      const link = await page.evaluate(() => navigator.clipboard.readText());
      assert.ok(link.startsWith(origin + "/canvas"));
      const b = await other.newPage();
      await b.goto(link, { waitUntil: "domcontentloaded" });
      await ready(b);
      const readX = async (p) =>
        await node(p, "hero-studio").evaluate((el) => el.style.left);
      assert.equal(await readX(page), "321px");
      assert.equal(await readX(b), "40px");
      assert.equal(await images(b).count(), 0);
      await select(b, "hero-studio");
      await edit(b, "X", 175);
      const prior = fixture("Reviewer's own image", 66);
      await b.locator('input[type="file"]').setInputFiles(prior);
      await expectImageCount(b, 1);
      const downloading = page.waitForEvent("download");
      await menu(page, "Save a copy");
      const dl = await downloading;
      const parts = [];
      for await (const c of await dl.createReadStream()) parts.push(c);
      const chooser = b.waitForEvent("filechooser");
      await menu(b, "Open canvas");
      await (
        await chooser
      ).setFiles({
        name: "pilot.canvas.json",
        mimeType: "application/json",
        buffer: Buffer.concat(parts),
      });
      await b
        .getByRole("status")
        .filter({ hasText: "Canvas opened" })
        .waitFor();
      await expectImageCount(b, 1);
      assert.equal(await readX(b), "321px");
      await select(b, "hero-studio");
      await edit(b, "X", 432);
      await b.reload({ waitUntil: "domcontentloaded" });
      await ready(b);
      assert.equal(await readX(b), "432px");
      assert.equal(await readX(page), "321px");
      await menu(b, "Restore previous canvas");
      await b
        .getByRole("status")
        .filter({ hasText: "Previous canvas restored" })
        .waitFor();
      await expectImageCount(b, 1);
      assert.equal(await readX(b), "175px");
      assert.equal(
        await images(b)
          .first()
          .evaluate(async (img) => (await fetch(img.src)).text()),
        prior.buffer.toString(),
      );
      await b.reload({ waitUntil: "domcontentloaded" });
      await ready(b);
      await expectImageCount(b, 1);
      assert.equal(await readX(b), "175px");
      await menu(b, "Restore previous canvas");
      await b
        .getByRole("status")
        .filter({ hasText: "Previous canvas restored" })
        .waitFor();
      assert.equal(await readX(b), "432px");
      await expectImageCount(b, 1);
      b.once("dialog", (dialog) => dialog.accept());
      await menu(b, "Reset workspace");
      await expectImageCount(b, 0);
      await b.reload({ waitUntil: "domcontentloaded" });
      await ready(b);
      await button(b, "More actions").click();
      assert.equal(
        await b
          .getByRole("menuitem", { name: "Restore previous canvas" })
          .count(),
        0,
      );
    } finally {
      await other.close();
    }
  },
);

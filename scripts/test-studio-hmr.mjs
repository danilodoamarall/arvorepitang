#!/usr/bin/env node
// Exercise the actual Next dev compiler and stdio protocol. Discovery, updates
// and deletion must happen exclusively in a disposable checkout.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const project = fileURLToPath(new URL("../", import.meta.url));
const root = fs.mkdtempSync(path.join(os.tmpdir(), "canvas-studio-hmr-"));
const slug = "hmr-contract-probe";
let server;
let browser;

// Turbopack cannot resolve a junction escaping the checkout. Use hard links
// only for installed, read-only dependencies. Source files are always copies.
function linkDependencies(source, destination) {
  fs.mkdirSync(destination);
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    if (entry.name === ".bin" || entry.name === ".cache") continue;
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    if (entry.isDirectory()) {
      linkDependencies(from, to);
    } else if (entry.isSymbolicLink()) {
      fs.cpSync(from, to, { verbatimSymlinks: true });
    } else {
      try {
        fs.linkSync(from, to);
      } catch (error) {
        if (
          !["EXDEV", "ENOSYS", "ENOTSUP", "EPERM", "EMLINK"].includes(
            error.code,
          )
        )
          throw error;
        fs.copyFileSync(from, to, fs.constants.COPYFILE_FICLONE);
      }
    }
  }
}

function copyCheckout() {
  console.log("Preparing isolated Studio checkout");
  for (const name of [
    "package.json",
    "package-lock.json",
    "tsconfig.json",
    "next.config.ts",
    "postcss.config.mjs",
    "src",
    "public",
    "scripts",
  ]) {
    fs.cpSync(path.join(project, name), path.join(root, name), {
      recursive: true,
      mode: fs.constants.COPYFILE_FICLONE,
      verbatimSymlinks: true,
      filter: (file) => path.basename(file) !== ".canvas-mcp.lock",
    });
  }
  const sourceDir = path.join(root, "src/canvas-screens");
  for (const dir of [
    path.join(root, "src"),
    sourceDir,
    path.join(sourceDir, "screens"),
  ]) {
    assert.ok(!fs.lstatSync(dir).isSymbolicLink(), "Fixture must be isolated");
  }
  assert.ok(
    !fs.existsSync(path.join(sourceDir, ".canvas-mcp-transaction.json")),
    "Workspace has an unfinished MCP write",
  );
  assert.ok(!fs.existsSync(path.join(sourceDir, "screens", slug + ".tsx")));
  assert.ok(
    !fs
      .readFileSync(path.join(sourceDir, "manifest.ts"), "utf8")
      .includes(slug),
  );
  linkDependencies(
    path.join(project, "node_modules"),
    path.join(root, "node_modules"),
  );
}

async function startDevServer() {
  const probe = net.createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const { port } = probe.address();
  probe.close();
  await once(probe, "close");
  const origin = "http://127.0.0.1:" + port;
  server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "dev",
      "--hostname",
      "127.0.0.1",
      "--port",
      String(port),
    ],
    {
      cwd: root,
      windowsHide: true,
      stdio: "inherit",
      env: {
        ...process.env,
        NEXT_TELEMETRY_DISABLED: "1",
        NODE_ENV: "development",
      },
    },
  );
  await once(server, "spawn");
  const deadline = Date.now() + 180000;
  while (Date.now() < deadline && server.exitCode === null) {
    const response = await fetch(origin + "/canvas", {
      signal: AbortSignal.timeout(180000),
    }).catch((error) => {
      if (error.cause?.code !== "ECONNREFUSED") throw error;
    });
    if (response) {
      await response.body?.cancel();
      assert.ok(response.ok, "Next /canvas replied " + response.status);
      return origin;
    }
    await delay(250);
  }
  throw new Error("Disposable Next dev server did not start");
}

function stopDevServer() {
  if (!server?.pid || server.exitCode !== null || server.signalCode !== null)
    return;
  // The Next CLI runs a child server. Stop this process tree only.
  if (process.platform === "win32") {
    const result = spawnSync(
      "taskkill.exe",
      ["/PID", String(server.pid), "/T", "/F"],
      { windowsHide: true },
    );
    assert.equal(result.status, 0, result.stderr?.toString());
  } else {
    server.kill("SIGTERM");
  }
}

function call(name, args = {}) {
  console.log("MCP", name, args.name ?? slug);
  const packet = {
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: { name, arguments: { id: slug, ...args } },
  };
  const result = spawnSync(
    process.execPath,
    ["--experimental-strip-types", "scripts/canvas-mcp.mts"],
    {
      cwd: root,
      encoding: "utf8",
      input: JSON.stringify(packet) + "\n",
      timeout: 240000,
      windowsHide: true,
    },
  );
  assert.equal(result.status, 0, result.error?.message ?? result.stderr);
  const response = JSON.parse(result.stdout);
  assert.equal(response.error, undefined, response.error?.message);
  return JSON.parse(response.result.content[0].text);
}

async function exercise(origin) {
  browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
  const page = await browser.newPage({
    viewport: { width: 1400, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text().slice(0, 450));
  });
  page.setDefaultTimeout(45000);
  const hero = page.locator('[data-node-id="hero-studio"]');
  const probe = page.locator('[data-node-id="' + slug + '"]');
  const artboards = page.locator('[data-node-kind="artboard"]');
  const button = (name) => page.getByRole("button", { name, exact: true });
  const expectHeroX = (x) =>
    page.waitForFunction(
      (expected) =>
        document.querySelector('[data-node-id="hero-studio"]')?.style.left ===
        expected + "px",
      x,
      { timeout: 5000 },
    );
  await page.goto(origin + "/canvas", {
    timeout: 180000,
    waitUntil: "domcontentloaded",
  });
  await page.locator('[data-studio-ready="true"]').waitFor();
  await hero.waitFor();
  const time = await page.evaluate(() => performance.timeOrigin);
  const initialX = await hero.evaluate((el) => parseFloat(el.style.left));
  const baseline = await artboards.count();
  const expectPreserved = async (count) => {
    assert.equal(await artboards.count(), count);
    assert.equal(
      await hero.evaluate((el) => parseFloat(el.style.left)),
      initialX + 1,
    );
    assert.equal(
      await page.evaluate(() => performance.timeOrigin),
      time,
      "HMR reloaded the document",
    );
    assert.equal(
      await button("Undo").isEnabled(),
      true,
      "HMR lost the pending Undo",
    );
    assert.deepEqual(errors, []);
  };
  // Make a real edit before Fast Refresh and leave an Undo operation pending.
  await page.keyboard.press("ArrowRight");
  await expectHeroX(initialX + 1);
  await expectPreserved(baseline);
  // The dev-only bridge must publish the local edit, not the manifest's x.
  await button("Connect MCP").click();
  await page.getByText("MCP connected", { exact: true }).waitFor();
  const local = call("get_selection");
  assert.equal(local.node.id, "hero-studio");
  assert.equal(local.node.x, initialX + 1);
  assert.equal(
    call("get_canvas_document").nodes.filter((node) => node.kind === "artboard")
      .length,
    baseline,
  );
  const closed = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/canvas-session") &&
      response.request().postDataJSON()?.snapshot === null,
  );
  await button("Disconnect MCP").click();
  assert.equal((await closed).status(), 204);
  assert.equal(
    fs
      .readdirSync(path.join(root, ".next", "dev", "canvas-sessions"))
      .filter((f) => f.endsWith(".json")).length,
    0,
  );
  const created = call("write_html_artboard", {
    name: "QA HMR V1",
    width: 480,
    height: 420,
    html: "<p>first-content</p>",
  });
  assert.equal(created.updated, false);
  await probe.getByText("first-content", { exact: true }).waitFor();
  await expectPreserved(baseline + 1);
  const changed = call("write_html_artboard", {
    name: "QA HMR V2",
    width: 620,
    html: "<p>second-content</p>",
  });
  assert.equal(changed.updated, true);
  await probe.getByText("second-content", { exact: true }).waitFor();
  await page.waitForFunction(
    (id) =>
      document.querySelector('[data-node-id="' + id + '"]')?.style.width ===
      "620px",
    slug,
  );
  assert.match(call("get_artboard_source").code, /second-content/);
  await expectPreserved(baseline + 1);
  await button("Inspect").click();
  const layer = page.locator(
    '[data-layer-id="' + slug + '"] button[aria-pressed]',
  );
  await layer.press("Enter");
  await button("Full Source").click();
  await page.waitForFunction(() =>
    [...document.querySelectorAll("pre")].some((pre) =>
      pre.innerText.includes("second-content"),
    ),
  );
  assert.equal(call("delete_artboard").deleted, slug);
  await probe.waitFor({ state: "detached" });
  await expectPreserved(baseline);
  await button("Undo").click();
  await expectHeroX(initialX);
  await button("Redo").click();
  await expectHeroX(initialX + 1);
  await expectPreserved(baseline);
  console.log(
    "PASS Studio HMR, MCP CRUD, Full Source, preserved edit and Undo/Redo",
  );
}

try {
  copyCheckout();
  await exercise(await startDevServer());
} finally {
  try {
    await browser?.close();
  } finally {
    stopDevServer();
    if (server?.pid && server.exitCode === null && server.signalCode === null)
      await once(server, "exit");
    fs.rmSync(root, {
      recursive: true,
      force: true,
      maxRetries: 8,
      retryDelay: 250,
    });
  }
}

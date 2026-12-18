import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

import { handleMcpRequest } from "./canvas-mcp.mts";

function makeTempWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "canvas-mcp-test-"));
  const screensDir = path.join(dir, "src", "canvas-screens", "screens");
  fs.mkdirSync(screensDir, { recursive: true });
  fs.copyFileSync(
    fileURLToPath(new URL("../src/canvas-screens/types.ts", import.meta.url)),
    path.join(dir, "src", "canvas-screens", "types.ts"),
  );
  fs.writeFileSync(
    path.join(screensDir, "hero-studio.tsx"),
    `export function HeroStudioScreen() { return <div>Hero</div>; }\n`,
    "utf8",
  );
  fs.writeFileSync(
    path.join(dir, "src", "canvas-screens", "manifest.ts"),
    `import { HeroStudioScreen } from "./screens/hero-studio";
import type { CanvasArtboardDefinition, CanvasFlowConnection } from "./types";

export const CANVAS_ARTBOARDS: CanvasArtboardDefinition[] = [
  {
    id: "hero-studio",
    name: "Hero Studio",
    device: "desktop",
    x: 40,
    y: 40,
    width: 1080,
    height: 680,
    Component: HeroStudioScreen,
  },
];

export const CANVAS_FLOWS: CanvasFlowConnection[] = [];
`,
    "utf8",
  );
  return dir;
}

function parseToolJson(res: ReturnType<typeof handleMcpRequest>) {
  assert.equal(res?.error, undefined, res?.error?.message);
  assert.ok(res && "result" in res && res.result);
  const content = (res.result as { content: { text: string }[] }).content;
  return JSON.parse(content[0]!.text);
}

const script = fileURLToPath(new URL("./canvas-mcp.mts", import.meta.url));
const writeTool = "write_html_artboard";
const pricing = { id: "pricing-card", name: "Pricing", html: "<b>€</b>" };
function workspace(t: TestContext) {
  const dir = makeTempWorkspace();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const base = path.join(dir, "src", "canvas-screens");
  const manifest = path.join(base, "manifest.ts");
  const screen = path.join(base, "screens", "pricing-card.tsx");
  const read = (file = manifest) => fs.readFileSync(file, "utf8");
  const edit = (fn: (source: string) => string) =>
    fs.writeFileSync(manifest, fn(read()));
  const call = (name: string, args: Record<string, unknown> = {}) =>
    handleMcpRequest(
      {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name, arguments: args },
      },
      dir,
    );
  const invoke = (name: string, args?: Record<string, unknown>) =>
    parseToolJson(call(name, args));
  const snapshot = () => [read(), fs.existsSync(screen) ? read(screen) : null];
  return { dir, manifest, screen, read, edit, call, invoke, snapshot };
}

test("MCP refuses to delete, replace or claim a manual file without a matching Artboard", (t) => {
  const w = workspace(t);
  fs.writeFileSync(w.screen, "MANUAL");
  const before = w.snapshot();
  for (const tool of ["delete_artboard", writeTool, "get_artboard_source"]) {
    assert.ok(w.call(tool, pricing)?.error);
    assert.deepEqual(w.snapshot(), before);
  }
});

test("MCP refuses global modals with actionable guidance before publishing a screen", (t) => {
  const w = workspace(t);
  const before = w.snapshot();
  for (const code of [
    'import { Dialog } from "@base-ui/react/dialog"; export function PricingCardScreen(){return <Dialog.Portal />}',
    'import { createPortal as overlay } from "react-dom"; export function PricingCardScreen(){return overlay(<p/>,document.body)}',
  ]) {
    const reply = w.call("create_artboard", { ...pricing, code });
    assert.match(reply?.error?.message ?? "", /ArtboardDialog.*ArtboardPortal/);
    assert.deepEqual(w.snapshot(), before);
  }
});

test("MCP validates inputs and named component values before touching either file", (t) => {
  const w = workspace(t);
  const before = w.snapshot();
  for (const code of [
    "",
    "export function PricingCardScreen(){return <p>}",
    "export function Different(){return null}",
    "export default function PricingCardScreen(){return null}",
    "type PricingCardScreen = string; export type { PricingCardScreen }",
    "function PricingCardScreen(){return null} export { type PricingCardScreen }",
    "export const PricingCardScreen = 42",
  ]) {
    assert.ok(w.call("create_artboard", { ...pricing, code })?.error, code);
    assert.deepEqual(w.snapshot(), before);
  }
  for (const invalid of [
    { width: NaN },
    { height: 42 },
    { id: "pricing--card" },
    { device: "pc" },
    { effectSlug: "bad" },
  ]) {
    assert.ok(w.call(writeTool, { ...pricing, ...invalid })?.error);
    assert.deepEqual(w.snapshot(), before);
  }
  const created = w.invoke(writeTool, { ...pricing, id: "123" });
  assert.equal(created.componentName, "Artboard123Screen");
  assert.ok(w.call(writeTool, { ...pricing, id: "artboard123" })?.error);
});

test("MCP locates real array delimiters, preserves comments and supports aliases, flows and single quotes", (t) => {
  const w = workspace(t);
  w.edit((s) =>
    s
      .replace("CANVAS_ARTBOARDS: ", "CANVAS_ARTBOARDS:\n")
      .replace("Hero Studio", "Hero ]; Studio")
      .replace("  {", "  /* ]; */ {")
      .replace("  },\n];", "  } // no comma\n];"),
  );
  w.invoke(writeTool, pricing);
  assert.equal(w.invoke("list_artboards").length, 2);
  w.edit((s) =>
    s
      .replace(
        'import { PricingCardScreen } from "./screens/pricing-card";',
        "import {\n  PricingCardScreen as LocalPrice,\n} from './screens/pricing-card';",
      )
      .replace("Component: PricingCardScreen", "Component: LocalPrice")
      .replace(
        "CanvasFlowConnection[] = []",
        "CanvasFlowConnection[] = [{id:'go',fromId:'hero-studio',toId:'pricing-card'}, {id:'keep',fromId:'hero-studio',toId:'hero-studio'}]",
      ),
  );
  assert.match(w.read(), /as LocalPrice/);
  const updated = w.invoke(writeTool, { ...pricing, name: "New" });
  assert.equal(updated.updated, true);
  assert.match(w.read(w.screen), /function PricingCardScreen/);
  assert.equal(w.read().split("./screens/pricing-card").length, 2);
  w.invoke("delete_artboard", { id: pricing.id });
  assert.doesNotMatch(w.read(), /pricing-card|LocalPrice/);
  assert.match(w.read(), /Hero \]; Studio/);
  assert.match(w.read(), /'keep'/);
  assert.match(w.read(), /\/\* \]; \*\//);
});

test("MCP preserves unspecified fields, tuning, snippets, internal dependencies and coordinates", (t) => {
  const w = workspace(t);
  w.invoke(writeTool, {
    ...pricing,
    effectSlug: "glass",
    defaultTheme: "dark",
    width: 721,
  });
  w.edit((s) =>
    s.replace(
      'effect: { slug: "glass" }',
      'effect: { slug: "glass", props: { size: 135 } }, snippets: { react: "CUSTOM" }, usesEffects: ["glass", "chrome-object"]',
    ),
  );
  const edit = w.invoke(writeTool, {
    ...pricing,
    name: "Plans",
    device: "desktop",
  });
  assert.equal(edit.name, "Plans");
  assert.equal(edit.width, 721);
  assert.equal(edit.defaultTheme, "dark");
  assert.equal(edit.x, 1220);
  assert.match(w.read(), /size: 135/);
  w.invoke(writeTool, { ...pricing, effectSlug: "vhs", description: "Plan" });
  assert.match(w.read(), /chrome-object/);
  assert.match(w.read(), /CUSTOM/);
  assert.doesNotMatch(w.read(), /size: 135/);
  const remove = w.invoke(writeTool, {
    ...pricing,
    effectSlug: null,
    defaultTheme: null,
    description: null,
  });
  assert.equal(remove.effect, null);
  assert.equal(remove.defaultTheme, "inherit");
  assert.match(w.read(), /chrome-object/);
  assert.match(w.read(), /CUSTOM/);
  const listed = w.invoke("list_artboards").at(-1);
  assert.equal(listed.name, pricing.name);
  assert.equal(listed.effect, null);
  assert.equal(listed.description, undefined);
});

test("MCP edits compact manifests with no trailing commas and preserves the directive prologue", (t) => {
  const w = workspace(t);
  w.edit((source) => '"use client";\n' + source.replace("  },\n];", "  }];"));
  w.invoke(writeTool, pricing);
  assert.match(w.read(), /^"use client";/);
  w.edit((source) =>
    source.replace(
      "Component: PricingCardScreen,\n  }",
      'Component: PricingCardScreen, effect: {slug:"glass"}}',
    ),
  );
  const updated = w.invoke(writeTool, {
    id: pricing.id,
    html: "updated",
    effectSlug: null,
    description: "Changed",
  });
  assert.equal(updated.name, pricing.name);
  assert.equal(updated.effect, null);
  assert.equal(updated.description, "Changed");
  assert.equal(w.invoke("list_artboards").length, 2);
});

test("MCP refuses ambiguous associations, shared bindings and imports used by other source files", (t) => {
  const w = workspace(t);
  w.invoke(writeTool, pricing);
  const original = w.read();
  for (const modified of [
    original.replace("./screens/pricing-card", "./screens/another"),
    original.replace(
      "Component: HeroStudioScreen",
      "Component: PricingCardScreen",
    ),
    original.replace(
      "import { PricingCardScreen }",
      "import { PricingCardScreen, Helper }",
    ),
  ]) {
    w.edit(() => modified);
    const before = w.snapshot();
    for (const action of ["delete_artboard", writeTool]) {
      assert.ok(w.call(action, pricing)?.error);
      assert.deepEqual(w.snapshot(), before);
    }
  }
  w.edit(() => original);
  fs.writeFileSync(
    path.join(w.dir, "src", "consumer.ts"),
    "export { PricingCardScreen } from './canvas-screens/screens/pricing-card';",
  );
  const before = w.snapshot();
  assert.ok(w.call("delete_artboard", pricing)?.error);
  assert.deepEqual(w.snapshot(), before);
});

test("MCP wire validates envelopes, ignores notifications and answers ping without opening the workspace", (t) => {
  const w = workspace(t);
  const requests = [
    "{",
    "null",
    "[]",
    '{"jsonrpc":"2.0","id":{},"method":"tools/list"}',
    '{"jsonrpc":"1.0","id":1,"method":"ping"}',
    '{"id":1,"method":"tools/list"}',
    '{"jsonrpc":"2.0","method":"notifications/cancelled","params":{"requestId":1}}',
    JSON.stringify({
      jsonrpc: "2.0",
      method: "tools/call",
      params: { name: writeTool, arguments: pricing },
    }),
    '{"jsonrpc":"2.0","id":0,"method":"ping"}',
    '{"jsonrpc":"2.0","id":"bad","method":"tools/call","params":{"name":"write_html_artboard","arguments":[]}}',
  ];
  const run = spawnSync(
    process.execPath,
    ["--experimental-strip-types", script],
    { cwd: w.dir, input: requests.join("\n") + "\n", encoding: "utf8" },
  );
  assert.equal(run.status, 0, run.stderr);
  const output = run.stdout
    .trim()
    .split(/\r?\n/)
    .map((line) => JSON.parse(line));
  assert.deepEqual(
    output.map((r) => r.error?.code),
    [-32700, -32600, -32600, -32600, -32600, -32600, undefined, -32602],
  );
  assert.deepEqual(output[6], { jsonrpc: "2.0", id: 0, result: {} });
  assert.equal(fs.existsSync(w.screen), false);
});

test("MCP protects live files on I/O failures and concurrent manual edits", (t) => {
  const w = workspace(t);
  w.invoke(writeTool, pricing);
  const before = w.snapshot();
  const { writeFileSync, renameSync, unlinkSync } = fs;
  const changed = { ...pricing, name: "Changed", html: "changed" };
  let hit = false;
  const write = t.mock.method(
    fs,
    "writeFileSync",
    (...args: Parameters<typeof writeFileSync>) => {
      const [file, data] = args;
      if (
        !hit &&
        path.dirname(String(file)) === path.dirname(w.screen) &&
        typeof data === "string"
      ) {
        hit = true;
        writeFileSync(file, data.slice(0, 15));
        throw new Error("Simulated partial write");
      }
      writeFileSync(...args);
    },
  );
  assert.match(
    w.call(writeTool, changed)?.error?.message ?? "",
    /partial write/,
  );
  assert.ok(hit);
  write.mock.restore();
  assert.deepEqual(w.snapshot(), before);
  const rename = t.mock.method(
    fs,
    "renameSync",
    (from: fs.PathLike, to: fs.PathLike) => {
      if (to === w.manifest)
        throw new Error("Simulated failed manifest publish");
      renameSync(from, to);
    },
  );
  assert.match(
    w.call(writeTool, changed)?.error?.message ?? "",
    /failed manifest publish/,
  );
  rename.mock.restore();
  assert.deepEqual(w.snapshot(), before);
  const unlink = t.mock.method(fs, "unlinkSync", (file: fs.PathLike) => {
    if (file === w.screen) throw new Error("Simulated failed screen removal");
    unlinkSync(file);
  });
  assert.match(
    w.call("delete_artboard", pricing)?.error?.message ?? "",
    /failed screen removal/,
  );
  unlink.mock.restore();
  assert.deepEqual(w.snapshot(), before);
  assert.equal(w.invoke("list_artboards").length, 2);

  // An editor outside the MCP lock saves between validation and publication.
  const mkdir = fs.mkdirSync;
  const manual = w.read() + "\n// saved in an external editor\n";
  const edit = t.mock.method(
    fs,
    "mkdirSync",
    (dir: fs.PathLike, options?: fs.MakeDirectoryOptions) => {
      if (dir === path.dirname(w.screen)) fs.writeFileSync(w.manifest, manual);
      return mkdir(dir, options);
    },
  );
  assert.match(
    w.call(writeTool, changed)?.error?.message ?? "",
    /changed during validation/,
  );
  edit.mock.restore();
  assert.deepEqual(w.snapshot(), [manual, before[1]]);
});

function processSource(id: string, setup: string) {
  return `
    import fs from "node:fs";
    import path from "node:path";
    import { handleMcpRequest } from ${JSON.stringify(pathToFileURL(script).href)};
    const wait = marker => {
      const limit=Date.now()+15000;
      while(!fs.existsSync(marker)){
        if(Date.now()>limit)throw Error("Timed out waiting for "+marker);
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,10);
      }
    };
    ${setup}
    const response=handleMcpRequest({jsonrpc:"2.0",id:1,method:"tools/call",params:{
      name:"write_html_artboard",arguments:{id:${JSON.stringify(id)},name:"New",html:"<p>New</p>"}
    }});
    if(response.error) throw Error(response.error.message);
    process.stdout.write(response.result.content[0].text);
  `;
}

const childArgs = ["--experimental-strip-types", "--input-type=module", "-e"];

test("MCP rolls back an interrupted commit on the next process's first read", (t) => {
  const w = workspace(t);
  w.invoke(writeTool, pricing);
  const before = w.snapshot();
  const child = spawnSync(
    process.execPath,
    [
      ...childArgs,
      processSource(
        pricing.id,
        `
    const rename=fs.renameSync;
    fs.renameSync=(from,to)=>{
      rename(from,to);
      if(path.basename(to)==="pricing-card.tsx") process.exit(77);
    };
  `,
      ),
    ],
    { cwd: w.dir, encoding: "utf8", timeout: 20000 },
  );
  assert.equal(child.status, 77, child.stderr);
  assert.notEqual(w.read(w.screen), before[1]);
  assert.equal(w.invoke("list_artboards").at(-1).name, pricing.name);
  assert.deepEqual(w.snapshot(), before);
});

test("MCP serializes two independent writers before computing positions", async (t) => {
  const w = workspace(t);
  function writer(slug: string, setup: string) {
    return new Promise<string>((resolve, reject) => {
      const child = spawn(
        process.execPath,
        [...childArgs, processSource(slug, setup)],
        { cwd: w.dir, timeout: 25000 },
      );
      let out = "",
        err = "";
      child.stdout.on("data", (data) => (out += data));
      child.stderr.on("data", (data) => (err += data));
      child.on("error", reject);
      child.on("close", (code) =>
        code === 0
          ? resolve(out)
          : reject(new Error(err || "writer timed out")),
      );
    });
  }
  // Hold the first writer after reading the manifest until the other has
  // attempted to acquire the same workspace. No scheduling sleeps needed.
  const a = writer(
    "alpha",
    `
    const read=fs.readFileSync;
    fs.readFileSync=(file,...args)=>{
      const data=read(file,...args);
      if(path.basename(String(file))==="manifest.ts"){
        fs.writeFileSync("alpha-read","");
        wait("beta-start");
      }
      return data;
    };
  `,
  );
  const b = writer(
    "beta",
    `
    wait("alpha-read");
    const mkdir=fs.mkdirSync;
    fs.mkdirSync=(file,...args)=>{
      if(path.basename(String(file))===".canvas-mcp.lock")fs.writeFileSync("beta-start","");
      return mkdir(file,...args);
    };
  `,
  );
  const responses = await Promise.all([a, b]);
  for (const response of responses) assert.equal(JSON.parse(response).ok, true);
  const listed = w.invoke("list_artboards");
  assert.deepEqual(
    listed.map((e: { id: string }) => e.id),
    ["hero-studio", "alpha", "beta"],
  );
  assert.equal(listed[2].x, listed[1].x + listed[1].width + 100);
});

test("MCP initialize and tools/list expose Paper-style Canvas Studio tools", () => {
  const init = handleMcpRequest({ id: 1, method: "initialize" });
  assert.equal(init?.error, undefined);

  const list = handleMcpRequest({ id: 2, method: "tools/list" });
  const tools = (list?.result as { tools: { name: string }[] }).tools.map(
    (t) => t.name,
  );
  assert.equal(tools.includes("write_html_artboard"), true);
  assert.equal(tools.includes("list_artboards"), true);
  assert.equal(tools.includes("get_artboard_source"), true);
  assert.equal(tools.includes("delete_artboard"), true);
});

test("MCP write_html_artboard creates a live screen, updates manifest, reads it back, and deletes cleanly", () => {
  const dir = makeTempWorkspace();
  try {
    const writeRes = handleMcpRequest(
      {
        id: 10,
        method: "tools/call",
        params: {
          name: "write_html_artboard",
          arguments: {
            id: "pricing-card",
            name: "Pricing Card",
            device: "card",
            effectSlug: "glass",
            html: `<section class="p-6"><h2>Pro Plan</h2></section>`,
          },
        },
      },
      dir,
    );
    const written = parseToolJson(writeRes);
    assert.equal(written.ok, true);
    assert.equal(written.x, 1220);
    assert.equal(written.width, 480);

    const listRes = handleMcpRequest(
      { id: 11, method: "tools/call", params: { name: "list_artboards" } },
      dir,
    );
    const listed = parseToolJson(listRes) as { id: string; effect?: string }[];
    assert.deepEqual(
      listed.map((a) => a.id),
      ["hero-studio", "pricing-card"],
    );
    assert.equal(listed[1]?.effect, "glass");

    const sourceRes = handleMcpRequest(
      {
        id: 12,
        method: "tools/call",
        params: {
          name: "get_artboard_source",
          arguments: { id: "pricing-card" },
        },
      },
      dir,
    );
    const source = parseToolJson(sourceRes) as { code: string };
    assert.match(source.code, /Pro Plan/);
    assert.match(source.code, /PricingCardScreen/);

    const delRes = handleMcpRequest(
      {
        id: 13,
        method: "tools/call",
        params: { name: "delete_artboard", arguments: { id: "pricing-card" } },
      },
      dir,
    );
    assert.equal(parseToolJson(delRes).deleted, "pricing-card");
    assert.equal(
      fs.existsSync(
        path.join(dir, "src", "canvas-screens", "screens", "pricing-card.tsx"),
      ),
      false,
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("Live document reads distinguish local Mirror selection, expiry and ambiguous tabs", (t) => {
  const dir = makeTempWorkspace();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const read = (name: string) =>
    handleMcpRequest(
      { id: 1, method: "tools/call", params: { name, arguments: {} } },
      dir,
    );
  assert.match(read("get_selection")?.error?.message ?? "", /Connect MCP/);
  const cache = path.join(dir, ".next", "dev", "canvas-sessions");
  fs.mkdirSync(cache, { recursive: true });
  const file = path.join(cache, "11111111-1111-4111-8111-111111111111.json");
  const node = {
    id: "local-2",
    kind: "artboard",
    isMirror: true,
    sourceId: "hero-studio",
    width: 611,
  };
  const snapshot = {
    schema: "canvasui.studio.context.v1",
    selectedId: node.id,
    tab: "inspect",
    nodes: [node],
    pins: [{ artboardId: node.id, note: "Contrast" }],
    flows: [],
  };
  fs.writeFileSync(file, JSON.stringify(snapshot));
  const selection = parseToolJson(read("get_selection"));
  assert.deepEqual(selection.node, node);
  assert.equal(selection.pins[0].note, "Contrast");
  assert.deepEqual(parseToolJson(read("get_canvas_document")).nodes, [node]);
  const second = path.join(cache, "22222222-2222-4222-8222-222222222222.json");
  fs.copyFileSync(file, second);
  assert.match(read("get_selection")?.error?.message ?? "", /multiple tabs/i);
  fs.utimesSync(second, 1, 1);
  assert.deepEqual(parseToolJson(read("get_selection")).node, node);
  fs.utimesSync(file, 1, 1);
  assert.match(read("get_selection")?.error?.message ?? "", /Connect MCP/);
});

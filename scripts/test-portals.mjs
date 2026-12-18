import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import tailwind from "@tailwindcss/postcss";
import { build } from "esbuild";
import { chromium } from "playwright";
import postcss from "postcss";

import { assertArtboardPortalPolicy } from "./canvas-portal-policy.mts";
import checkScreen from "./canvas-portal-loader.mjs";

const root = path.resolve(import.meta.dirname, "..");
const resourcePath = "src/canvas-screens/screens/portal-probe.tsx";
const probe = `
  "use client";
  import { Dialog } from "@base-ui/react/dialog";
  export function PortalProbeScreen() {
    return <Dialog.Root defaultOpen><Dialog.Portal>
      <Dialog.Backdrop style={{position:"fixed", inset:0}} />
      <Dialog.Popup><Dialog.Title>Global probe</Dialog.Title></Dialog.Popup>
    </Dialog.Portal></Dialog.Root>;
  }
`;

test("authorship rejects document modals and gives a scoped replacement", () => {
  for (const source of [
    probe,
    'import { Portal as Mount } from "library"; const a = <Mount />;',
    'import { createPortal as mount } from "react-dom"; mount(<p/>, document.body);',
    "ReactDOM.createPortal(<p/>, document.body);",
    "const Mount = Dialog.Portal; const view = <Mount />;",
    "const {Portal: Mount} = Dialog; const view = <Mount />;",
    'ReactDOM["createPortal"](<p/>, document.body);',
    'document.querySelector("dialog")?.showModal();',
    'import { TooltipContent } from "@/components/ui/tooltip"; const a = <TooltipContent />;',
  ])
    assert.throws(
      () => assertArtboardPortalPolicy(source, resourcePath),
      /portal-probe\.tsx:\d+.*ArtboardDialog.*ArtboardPortal/,
    );

  const valid =
    "export const Screen = () => <ArtboardPortal>Dialog.Portal</ArtboardPortal>;";
  assert.equal(checkScreen.call({ resourcePath }, valid), valid);
  const guarded = checkScreen.call({ resourcePath }, probe);
  assert.match(guarded, /as PortalProbeScreen/);
  assert.doesNotMatch(guarded, /@base-ui|defaultOpen/);
});

async function bundleFixture() {
  const { outputFiles } = await build({
    stdin: {
      resolveDir: root,
      loader: "tsx",
      contents: `
        import { createRoot } from "react-dom/client";
        import { StrictMode, useState } from "react";
        import { ArtboardFrame } from "@/components/canvas/artboard-frame";
        import { ArtboardDialog, ArtboardPortal } from "@/components/canvas/artboard-portal";
        import { PortalProbeScreen } from "guarded-screen";
        function Screen({ startOpen = false }) {
          const [open, change] = useState(startOpen);
          return <>
            <input aria-label="Name" />
            <button onClick={() => change(true)}>Open dialog</button>
            <ArtboardPortal><span data-layer="" style={{position:"absolute",bottom:0}}>Local layer</span></ArtboardPortal>
            <ArtboardDialog open={open} title="Local dialog" onClose={() => change(false)}>
              <button onClick={() => change(false)}>Confirm</button>
            </ArtboardDialog>
          </>;
        }
        function InitiallyOpen() { return <Screen startOpen />; }
        function Studio() {
          const [live, setLive] = useState(null);
          const [pin, setPin] = useState(null);
          const [count, setCount] = useState(0);
          function frame(id, x, Component) {
            const node = {id, x, y:100, width:460, height:320, opacity:100, name:id, device:"card",
              themeOverride:"dark", definition:{Component}};
            return <ArtboardFrame node={node} isInteracting={live === id} tool="move" zoom={0.8}
              onToggleInteract={() => setLive(live === id ? null : id)}
              pins={id === "first" ? [{id:"pin", rx:0.22, ry:0.6, note:"Review"}] : []}
              activePinId={pin} onSelectPin={setPin}/>;
          }
          return <>
            <button id="studio" onClick={() => setCount(n=>n+1)}>Studio {count}</button>
            <div style={{transform:"scale(.8)",transformOrigin:"0 0"}}>
              {frame("first", 40, Screen)}
              {frame("second", 600, InitiallyOpen)}
              <PortalProbeScreen />
            </div>
          </>;
        }
        window.addEventListener("keydown", e => {
          if (e.key === "Escape") document.body.dataset.escape = "escaped";
        });
        createRoot(document.querySelector("main")).render(<StrictMode><Studio /></StrictMode>);
      `,
    },
    jsx: "automatic",
    // No effect is selected here. Exercise the real frame and its children
    // without bundling all optional GPU engines or the entire icon catalog.
    external: ["@/components/docs/live/*"],
    plugins: [
      {
        name: "screen-fixture",
        setup(builder) {
          builder.onResolve({ filter: /^guarded-screen$/ }, () => ({
            path: resourcePath,
            namespace: "screen",
          }));
          builder.onLoad({ filter: /.*/, namespace: "screen" }, () => ({
            contents: checkScreen.call({ resourcePath }, probe),
            loader: "tsx",
            resolveDir: root,
          }));
          builder.onResolve({ filter: /^@\/components\/icons$/ }, () => ({
            path: "icons",
            namespace: "fixture",
          }));
          builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({
            contents:
              "export const Play = () => null, Sparkles = Play, X = Play, Check = Play;",
          }));
        },
      },
    ],
    bundle: true,
    format: "iife",
    write: false,
  });
  return outputFiles[0].text;
}

test("Chromium confines keyboard, backdrop and overlays to their own live Artboard", async (t) => {
  const from = path.resolve(root, "src/app/globals.css");
  const [{ css }, fixture] = await Promise.all([
    postcss([tailwind({ base: root })]).process(readFileSync(from, "utf8"), {
      from,
    }),
    bundleFixture(),
  ]);
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_EXECUTABLE,
    channel: process.env.CHROME_CHANNEL,
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setContent("<!doctype html><main></main>");
  await page.addStyleTag({ content: css });
  await page.addScriptTag({ content: fixture });
  assert.deepEqual(errors, []);
  const first = page.locator('[data-node-id="first"]');
  const second = page.locator('[data-node-id="second"]');
  const header = (frame) =>
    frame.locator("[data-artboard-header]").getByRole("button", {
      name: /^(Interact|Live .*Esc)$/,
    });
  const focused = (element) =>
    element.evaluate((el) => document.activeElement === el);
  const active = page.locator("[data-canvas-interact=true]");
  const modal = page.getByRole("dialog");
  const studio = page.locator("#studio");
  await header(first)
    .waitFor()
    .catch(async (error) => {
      throw new Error(
        [error.message, ...errors, await page.locator("body").innerHTML()]
          .join("\n")
          .slice(0, 1800),
      );
    });
  assert.match(await page.getByRole("alert").innerText(), /ArtboardDialog/);
  assert.equal(await page.locator("[data-artboard-content][inert]").count(), 2);
  assert.equal(await page.locator("[data-artboard-overlays]").count(), 0);
  assert.equal(await modal.count(), 0);
  // Editing and interaction are separate stops before the inert preview.
  await first.getByRole("button", { name: "Edit elements", exact: true }).focus();
  await page.keyboard.press("Tab");
  assert.ok(await focused(header(first)), "Interact follows Edit elements");
  await page.keyboard.press("Tab");
  const pin = first.getByRole("button", { name: /Review pin/ });
  assert.ok(await focused(pin), "Tab bypasses design-mode screen controls");
  await page.keyboard.press("Enter");
  await first.locator("textarea").waitFor();
  await pin.click();

  await first.getByTitle("Double-click to interact inside screen").dblclick();
  const input = first.getByRole("textbox");
  await input.fill("Form survives overlay");
  const trigger = first.getByRole("button", { name: "Open dialog" });
  await trigger.click();
  await modal.waitFor();
  assert.equal(
    await first.locator("[data-artboard-overlays] [data-layer]").count(),
    1,
  );
  assert.equal(await second.locator("[data-artboard-overlays]").count(), 0);
  assert.deepEqual(
    await first.locator("[data-artboard-backdrop]").boundingBox(),
    await active.boundingBox(),
  );
  assert.ok(await modal.evaluate((el) => !!el.closest(".canvas-theme-dark")));
  assert.equal(
    await studio.evaluate((el) => !!el.closest("[inert],[aria-hidden=true]")),
    false,
  );
  const close = modal.getByRole("button", { name: "Close dialog" });
  assert.ok(await focused(close));
  await page.keyboard.press("Shift+Tab");
  assert.ok(await focused(modal.getByRole("button", { name: "Confirm" })));
  await page.keyboard.press("Tab");
  assert.ok(await focused(close));
  await page.keyboard.press("Escape");
  await modal.waitFor({ state: "detached" });
  assert.ok(
    await focused(trigger),
    "Escape restores the opener after inert is released",
  );
  assert.equal(await page.locator("body").getAttribute("data-escape"), null);
  assert.equal(await input.inputValue(), "Form survives overlay");
  await trigger.click();
  await studio.click();
  assert.equal(await studio.innerText(), "Studio 1");
  await header(second).click();
  await second.getByRole("dialog").waitFor();
  assert.equal(await first.locator("[data-artboard-overlays]").count(), 0);
  assert.deepEqual(
    await second.locator("[data-artboard-backdrop]").boundingBox(),
    await active.boundingBox(),
  );
  await header(second).click();
  assert.equal(await page.locator("[data-artboard-overlays]").count(), 0);
  assert.equal(await page.locator("[data-artboard-content][inert]").count(), 2);
  assert.deepEqual(errors, []);
});

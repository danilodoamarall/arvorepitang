"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import catalog from "./devl-catalog.json";
import type { CanvasArtboardDefinition, CanvasFlowConnection } from "./types";

export const RenderDemo = createContext(false);

function LocalPreview({ slug, title }: { slug: string; title: string }) {
  const active = useContext(RenderDemo);
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    let detach = () => {};
    function theme() {
      const root = el?.contentDocument?.documentElement;
      if (!root) return;
      const dark =
        !!el?.closest(".canvas-theme-dark, .dark") &&
        !el?.closest(".canvas-theme-light");
      root.classList.toggle("dark", dark);
      root.style.colorScheme = dark ? "dark" : "light";
    }
    function attach() {
      detach();
      theme();
      const doc = el?.contentDocument;
      if (!doc) return;
      const exit = (event: KeyboardEvent) => {
        if (
          event.key !== "Escape" ||
          event.defaultPrevented ||
          doc.querySelector('[role="dialog"],[role="menu"],[role="listbox"]')
        )
          return;
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      };
      doc.addEventListener("keydown", exit);
      detach = () => doc.removeEventListener("keydown", exit);
    }
    const observer = new MutationObserver(theme);
    for (let node = el.parentElement; node; node = node.parentElement)
      observer.observe(node, { attributes: true, attributeFilter: ["class"] });
    el.addEventListener("load", attach);
    attach();
    return () => {
      observer.disconnect();
      detach();
      el.removeEventListener("load", attach);
    };
  }, [active]);
  return (
    <div
      data-devl-screen={slug}
      className="size-full bg-white bg-cover bg-top"
      style={{ backgroundImage: "url(/devl-thumbs/" + slug + ".webp)" }}
    >
      {active && (
        <iframe
          ref={frame}
          data-devl-frame={slug}
          title={title}
          src={"/devl/" + slug + ".html"}
          className="block size-full border-0"
          referrerPolicy="no-referrer"
        />
      )}
    </div>
  );
}

export const devlWorkspace = {
  key: "canvasui.studio.devl.v1",
  flows: [] as CanvasFlowConnection[],
  manifest: catalog.map<CanvasArtboardDefinition>(
    ({ slug, name, description }, index) => ({
      id: "devl-" + slug,
      name,
      description,
      device: "desktop",
      x: 40 + (index % 7) * 1450,
      y: 40 + Math.floor(index / 7) * 1060,
      width: 1280,
      height: 800,
      devlSlug: slug,
      defaultTheme: "light",
      Component: function DevlScreen() {
        return <LocalPreview slug={slug} title={name} />;
      },
    }),
  ),
};

export function DevlPicker({
  id,
  focus,
}: {
  id: string | null;
  focus: (id: string) => void;
}) {
  return (
    <select
      aria-label="Devl screens"
      className="max-w-44 truncate rounded-full bg-muted px-2 py-1 text-xs"
      value={id ?? ""}
      onChange={(e) => focus(e.target.value)}
    >
      <option disabled value="">
        42 screens
      </option>
      {Array.from(new Set(catalog.map((item) => item.category))).map(
        (category) => (
          <optgroup label={category} key={category}>
            {catalog
              .filter((item) => item.category === category)
              .map(({ slug, name }, i) => (
                <option value={"devl-" + slug} key={slug}>
                  {i + 1}. {name}
                </option>
              ))}
          </optgroup>
        ),
      )}
    </select>
  );
}

export function DevlSource({ slug }: { slug: string }) {
  const [demo, setDemo] = useState(false);
  const [code, setCode] = useState("");
  const [status, setStatus] = useState("");
  const file = demo ? "demo.tsx" : slug + ".tsx";
  const url = "/devl/source/src/registry/items/" + slug + "/" + file + ".txt";
  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw Error();
        return response.text();
      })
      .then((text) => {
        if (!controller.signal.aborted) setCode(text);
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("Source unavailable");
      });
    return () => controller.abort();
  }, [url]);
  return (
    <div className="space-y-3 p-3 text-xs">
      <div className="flex gap-3">
        {[false, true].map((value) => (
          <button
            className="rounded-md px-2 py-1 aria-pressed:bg-muted"
            key={String(value)}
            aria-pressed={demo === value}
            onClick={() => {
              if (value !== demo) {
                setDemo(value);
                setCode("");
                setStatus("");
              }
            }}
          >
            {value ? "Demo props" : "Full Source"}
          </button>
        ))}
      </div>
      <div className="flex justify-between">
        <a href={url} download={file}>
          {file} ↓
        </a>
        <button
          disabled={!code}
          onClick={() =>
            navigator.clipboard.writeText(code).then(
              () => setStatus("Copied"),
              () => setStatus("Copy failed"),
            )
          }
        >
          Copy code
        </button>
      </div>
      {status && <div role="status">{status}</div>}
      <pre className="max-h-72 overflow-auto rounded-md bg-muted p-2 text-[11px] select-text">
        {code}
      </pre>
      <p>Original React source. Visual edits stay in this Canvas.</p>
      <div className="flex gap-3 underline">
        <a
          href={"https://devl.dev/screens/" + slug}
          target="_blank"
          rel="noreferrer"
        >
          Devl ↗
        </a>
        <a href="/devl/source/index.json" target="_blank">
          Sources
        </a>
        <a href="/devl/source/NOTICE.md.txt" target="_blank">
          Licenses
        </a>
      </div>
    </div>
  );
}

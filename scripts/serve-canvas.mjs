#!/usr/bin/env node
import { createServer } from "node:http";
import { readFileSync, readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { extname, join } from "node:path";
import { once } from "node:events";

const out = join(import.meta.dirname, "..", "out");
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".glb": "model/gltf-binary",
  ".webmanifest": "application/manifest+json",
  ".xml": "application/xml",
  ".md": "text/markdown",
};

// Request paths are only map keys. Only regular exported files can be served.
// Keep the editor, framework chunks and Devl frames together in memory so a
// concurrent Next build cannot remove files from an already running Canvas.
function snapshot() {
  const files = new Map();
  function visit(folder, prefix) {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name);
      const key = prefix + "/" + entry.name;
      if (entry.isDirectory()) visit(path, key);
      else if (entry.isFile() && types[extname(key)]) {
        const bytes = /^\/(docs|r)\//.test(key) ? null : readFileSync(path);
        files.set(key, { path, bytes, type: types[extname(key)] });
      }
    }
  }
  visit(out, "");
  const catalog = JSON.parse(
    readFileSync(
      join(import.meta.dirname, "../src/canvas-screens/devl-catalog.json"),
      "utf8",
    ),
  );
  if (catalog.length !== 42) throw Error("Catalogo Devl incompleto.");
  const required = [
    "/canvas.html",
    "/canvas/devl.html",
    ...catalog.flatMap(({ slug }) => [
      "/devl/" + slug + ".html",
      "/devl/" + slug + ".js",
      "/devl-thumbs/" + slug + ".webp",
    ]),
  ];
  for (const key of required) {
    if (!files.get(key)?.bytes?.length)
      throw Error(
        "Build incompleto. Falta " + key + ". Execute npm run build.",
      );
  }
  const id = createHash("sha256")
    .update(out)
    .update(files.get("/canvas/devl.html").bytes)
    .digest("hex");
  return { files, id };
}

export async function startCanvas(port = 3000, { review } = {}) {
  const { files, id } = snapshot();
  const server = createServer(async (req, res) => {
    const fail = (status) => {
      res.writeHead(status);
      res.end();
    };
    const local = server.address()?.port;
    if (
      !["localhost:" + local, "127.0.0.1:" + local].includes(req.headers.host)
    )
      return fail(403);
    if (review && req.url === "/api/review") return review(req, res);
    if (req.method !== "GET" && req.method !== "HEAD") return fail(405);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    try {
      const key =
        decodeURIComponent(req.url.split("?")[0]).replace(/\/$/, "") ||
        "/index";
      if (key === "/__canvas_local") {
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ id }));
        return;
      }
      const file =
        files.get(key) ??
        files.get(key + ".html") ??
        files.get(key + "/index.html");
      if (!file) return fail(404);
      const body = file.bytes ?? (await readFile(file.path));
      res.writeHead(200, {
        "Content-Type": file.type,
        "Content-Length": body.length,
      });
      res.end(req.method === "HEAD" ? undefined : body);
    } catch {
      fail(404);
    }
  });
  try {
    server.listen(port, "127.0.0.1");
    await once(server, "listening");
  } catch (error) {
    if (error.code !== "EADDRINUSE") throw error;
    const app = await fetch("http://127.0.0.1:" + port + "/__canvas_local", {
      redirect: "error",
      signal: AbortSignal.timeout(2000),
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    if (app?.id !== id)
      throw Error(
        "Porta " +
          port +
          " ocupada por outro processo ou outra versao. Nenhum processo foi encerrado.",
      );
    return { port, reused: true, close: async () => {} };
  }
  return {
    port: server.address().port,
    reused: false,
    close: () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      }),
  };
}

if (import.meta.main) {
  try {
    const { port, reused } = await startCanvas();
    const url = "http://localhost:" + port + "/canvas/devl";
    console.error(
      reused
        ? "Canvas ja esta aberto."
        : "Canvas local ativo. Mantenha esta janela aberta para usar o editor. Ctrl+C para encerrar.",
    );
    console.log(JSON.stringify({ url, reused }));
    if (process.argv.includes("--chrome")) {
      const { spawn } = await import("node:child_process");
      const { existsSync } = await import("node:fs");
      const chrome = [
        process.env.ProgramFiles,
        process.env["ProgramFiles(x86)"],
        process.env.LOCALAPPDATA,
      ]
        .filter(Boolean)
        .map((dir) =>
          join(dir, "Google", "Chrome", "Application", "chrome.exe"),
        )
        .find((p) => existsSync(p));
      if (chrome) {
        const browser = spawn(chrome, ["--new-window", url], {
          stdio: "ignore",
          detached: true,
        });
        browser.on("error", () =>
          console.error("Abra no Google Chrome: " + url),
        );
        browser.unref();
      } else console.error("Abra no Google Chrome: " + url);
    }
  } catch (error) {
    console.error(
      error.code === "ENOENT"
        ? "Arquivos locais ausentes. Execute npm run build antes de abrir."
        : error.message,
    );
    process.exitCode = 1;
  }
}

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import handle from "./api/review.js";
import { compileKit } from "./build.mjs";
const kit = await compileKit();
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".json": "application/json",
  ".txt": "text/plain",
};
const port = Number(process.env.PORT || 4173);
createServer(async (req, res) => {
  const path = req.url.split("?")[0];
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
  );
  if (path === "/api/review") return handle(req, res);
  try {
    if (!/^\/[\w.-]*$/.test(path)) throw Error();
    const file = path === "/" ? "/index.html" : path;
    const bytes =
      file === "/kit.js"
        ? kit
        : await readFile(new URL("./public" + file, import.meta.url));
    res.setHeader(
      "Content-Type",
      types[extname(file)] || "application/octet-stream",
    );
    res.end(bytes);
  } catch {
    res.writeHead(404).end();
  }
}).listen(port, "127.0.0.1", () =>
  console.log("Pitang Skills em http://127.0.0.1:" + port),
);

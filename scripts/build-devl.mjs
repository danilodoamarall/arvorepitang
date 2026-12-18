#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";

const project = fileURLToPath(new URL("../", import.meta.url));
const vendor = path.join(project, "vendor/devl");
const out = path.join(project, "public/devl");
const read = (file) => fs.readFileSync(path.join(vendor, file), "utf8");
const catalog = JSON.parse(
  fs.readFileSync(
    path.join(project, "src/canvas-screens/devl-catalog.json"),
    "utf8",
  ),
);
const lock = createHash("sha256")
  .update(read("package-lock.json"))
  .digest("hex");
const stamp = path.join(vendor, "node_modules/.canvas-lock");
if (!fs.existsSync(stamp) || fs.readFileSync(stamp, "utf8") !== lock) {
  execFileSync(
    process.execPath,
    [
      process.env.npm_execpath,
      "ci",
      "--ignore-scripts",
      "--no-fund",
      "--no-audit",
    ],
    { cwd: vendor, stdio: "inherit" },
  );
  fs.writeFileSync(stamp, lock);
}
fs.mkdirSync(out, { recursive: true });
const entries = {};
for (const { slug } of catalog) {
  if (!/^[a-z0-9-]+$/.test(slug) || entries[slug])
    throw Error("Invalid Devl slug");
  entries[slug] = "demo:" + slug;
}
if (Object.keys(entries).length !== 42) throw Error("Expected all 42 screens");
await build({
  absWorkingDir: vendor,
  entryPoints: entries,
  bundle: true,
  format: "esm",
  splitting: true,
  outdir: out,
  platform: "browser",
  jsx: "automatic",
  minify: true,
  legalComments: "eof",
  tsconfig: path.join(vendor, "tsconfig.json"),
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [
    {
      name: "devl-demo",
      setup(builder) {
        builder.onResolve({ filter: /^demo:/ }, ({ path }) => ({
          path: path.slice(5),
          namespace: "devl",
        }));
        builder.onLoad(
          { filter: /.*/, namespace: "devl" },
          ({ path: slug }) => ({
            resolveDir: vendor,
            contents:
              'import {mount} from "./entry"; import Demo from "./src/registry/items/' +
              slug +
              '/demo";mount(Demo);',
          }),
        );
      },
    },
  ],
});
// Keep the portal on the same React, Coss and Motion versions as the originals.
await build({
  absWorkingDir: vendor,
  entryPoints: ["src/pitang/app.jsx"],
  bundle: true,
  format: "iife",
  outfile: path.join(out, "pitang.js"),
  platform: "browser",
  jsx: "automatic",
  minify: true,
  legalComments: "eof",
  tsconfig: path.join(vendor, "tsconfig.json"),
  define: { "process.env.NODE_ENV": '"production"' },
});
const from = path.join(vendor, "src/app/globals.css");
const base = read("src/app/globals.css").replace(
  '@import "tailwindcss";',
  '@import "tailwindcss" source(none);\n@source "../";\n@source inline("antialiased min-h-svh *:h-svh! *:min-h-[600px] bg-background");',
);
const result = await postcss([
  tailwind({ base: vendor, optimize: true }),
]).process(base, { from });
const files = [
  "LICENSE",
  "NOTICE.md",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "entry.tsx",
  "src/app/globals.css",
  "src/lib/utils.ts",
];
for (const file of fs.readdirSync(path.join(vendor, "src/components/ui")))
  files.push("src/components/ui/" + file);
let fonts = "";
for (const name of ["inter", "geist-mono"]) {
  const dir = path.join(vendor, "node_modules/@fontsource-variable", name);
  fs.copyFileSync(
    path.join(dir, "files", name + "-latin-wght-normal.woff2"),
    path.join(out, name + ".woff2"),
  );
  fs.copyFileSync(
    path.join(dir, "LICENSE"),
    path.join(out, name + "-LICENSE.txt"),
  );
  fonts +=
    "@font-face{font-family:" +
    name +
    ";font-weight:100 900;font-display:swap;src:url(./" +
    name +
    '.woff2) format("woff2")}';
}
fs.writeFileSync(
  path.join(out, "screen.css"),
  fonts +
    result.css +
    "\n:root{--font-sans:inter,Arial,sans-serif;--font-heading:inter,Arial,sans-serif;--font-mono:geist-mono,monospace}",
);
for (const { slug, name } of catalog) {
  const dir = "src/registry/items/" + slug + "/";
  files.push(dir + slug + ".tsx", dir + "demo.tsx", dir + "meta.json");
  fs.writeFileSync(
    path.join(out, slug + ".html"),
    "<!doctype html><html class=\"antialiased\" data-theme-scope lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'self';style-src 'self' 'unsafe-inline';img-src 'self' data: blob:;form-action 'none';base-uri 'none';connect-src 'none'\"><title>" +
      name +
      '</title><link rel="stylesheet" href="./screen.css"><script type="module" src="./' +
      slug +
      '.js"></script></head><body class="min-h-svh bg-background"><main class="min-h-svh *:h-svh! *:min-h-[600px]"></main></body></html>',
  );
}
for (const file of files) {
  const dest = path.join(out, "source", file + ".txt");
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, read(file));
}
fs.writeFileSync(path.join(out, "source/index.json"), JSON.stringify(files));
console.log(
  JSON.stringify({ devl: catalog.length, sourceFiles: files.length }),
);

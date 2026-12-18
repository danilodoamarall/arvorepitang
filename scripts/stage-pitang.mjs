import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Package only the Pitang routes. The root of the original export is Canvas UI.
const root = fileURLToPath(new URL("../", import.meta.url));
const stage = mkdtempSync(join(tmpdir(), "arvorepitang-vercel-"));
const site = join(stage, "public");
const json = (file, value) =>
  writeFileSync(join(stage, file), JSON.stringify(value, null, 2) + "\n");
const copy = (source, destination = source) =>
  cpSync(join(root, "out", source), join(site, destination), { recursive: true });

mkdirSync(site);
for (const slug of ["pour-hero", "intake-survey", "painel"]) {
  for (const suffix of [".html", ".txt", ""]) copy(slug + suffix);
}
copy("pour-hero.html", "index.html");
copy("pour-hero.txt", "index.txt");
for (const asset of [
  "_next/static", "diego.webp", "pitang.png", "icons.svg", "favicon.ico",
  "favicon.svg", "apple-touch-icon.png", "devl-AGPL-3.0.txt",
  "devl/pitang.js", "devl/screen.css", "devl/inter.woff2", "devl/geist-mono.woff2",
]) copy(asset);

cpSync(join(root, "portal/api/review.js"), join(stage, "api/review.js"));
cpSync(join(root, "portal/public/map.json"), join(site, "map.json"));
json("public/site.webmanifest", {
  name: "Autoavaliação de competências · Pitang",
  short_name: "Pitang",
  start_url: "/",
  display: "standalone",
});
json("package.json", { private: true, type: "module", engines: { node: "24.x" } });
json("vercel.json", {
  framework: null,
  outputDirectory: "public",
  cleanUrls: true,
  headers: [{
    source: "/(.*)",
    headers: [
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "X-Content-Type-Options", value: "nosniff" },
    ],
  }],
});
console.log(stage);

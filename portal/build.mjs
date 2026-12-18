import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
const cwd = fileURLToPath(new URL(".", import.meta.url));
const sources = {};
for (const id of ["evilcharts", "lucide-animated", "ncdai"]) {
  const filename = resolve(cwd, "registry", id + ".json");
  Object.assign(sources, JSON.parse(await readFile(filename, "utf8")));
}
export async function compileKit() {
  const result = await build({
    absWorkingDir: cwd,
    entryPoints: ["ui.jsx"],
    jsx: "automatic",
    bundle: true,
    write: false,
    format: "esm",
    minify: true,
    target: "es2022",
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [
      {
        name: "shadcn-sources",
        setup(api) {
          api.onResolve({ filter: /^@\/components\// }, ({ path }) => ({
            path,
            namespace: "registry",
          }));
          api.onResolve({ filter: /^@\/lib\/utils$/ }, () => ({
            path: resolve(cwd, "utils.js"),
          }));
          api.onLoad({ filter: /.*/, namespace: "registry" }, ({ path }) => ({
            contents: sources[path],
            loader: "tsx",
            resolveDir: cwd,
          }));
        },
      },
    ],
  });
  return result.outputFiles[0].contents;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const kit = await compileKit();
  if (!process.argv.includes("--check"))
    await writeFile(resolve(cwd, "public/kit.js"), kit);
  console.log("Pitang UI", Math.round(kit.length / 1024), "KiB");
}

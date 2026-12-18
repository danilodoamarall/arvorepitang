import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { screenPath } from "./canvas-mcp-storage.mts";
import { assertArtboardPortalPolicy } from "./canvas-portal-policy.mts";

function failOnDiagnostic(diagnostic: ts.Diagnostic | undefined) {
  if (!diagnostic) return;
  const file = diagnostic.file
    ? path.basename(diagnostic.file.fileName)
    : "Canvas manifest";
  throw new Error(
    `${file} TS${diagnostic.code}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, " ")}`,
  );
}

// Check the actual proposed import and export together, before publishing.
// A syntax-only transpile cannot distinguish type-only or default exports,
// imported aliases, missing symbols, or a numeric value named *Screen.
export function validatePair(
  dir: string,
  slug: string,
  manifest: string,
  screen: string | null,
  exportName?: string,
) {
  const root = path.resolve(dir, "../..");
  const manifestFile = path.join(dir, "manifest.ts");
  const screenFile = screenPath(dir, slug);
  if (screen !== null)
    assertArtboardPortalPolicy(screen, path.relative(root, screenFile));
  const config = path.join(root, "tsconfig.json");
  const options: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.Preserve,
    noLib: true,
    types: [],
    noEmit: true,
  };
  if (fs.existsSync(config)) {
    const parsed = ts.readConfigFile(config, ts.sys.readFile);
    failOnDiagnostic(parsed.error);
    const loaded = ts.convertCompilerOptionsFromJson(
      parsed.config.compilerOptions ?? {},
      root,
    );
    failOnDiagnostic(loaded.errors[0]);
    Object.assign(options, { noLib: false, types: undefined }, loaded.options, {
      noEmit: true,
      skipLibCheck: true,
    });
  }
  const host = ts.createCompilerHost(options);
  const key = (file: string) => host.getCanonicalFileName(path.resolve(file));
  const overlay = new Map([
    [key(manifestFile), manifest],
    [key(screenFile), screen],
  ]);
  const { fileExists, getSourceFile, directoryExists } = host;
  host.fileExists = (file) =>
    overlay.has(key(file)) ? overlay.get(key(file)) !== null : fileExists(file);
  host.directoryExists = (folder) =>
    key(folder) === key(path.dirname(screenFile)) ||
    !!directoryExists?.(folder);
  host.getSourceFile = (file, version, ...rest) => {
    const source = overlay.get(key(file));
    if (source === null) return undefined;
    if (source === undefined) return getSourceFile(file, version, ...rest);
    return ts.createSourceFile(file, source, version, true);
  };
  const files = screen === null ? [manifestFile] : [manifestFile, screenFile];
  const program = ts.createProgram(files, options, host);
  for (const file of files) {
    const source = program.getSourceFile(file);
    if (!source) throw new Error(`Cannot resolve ${file}.`);
    failOnDiagnostic(program.getSyntacticDiagnostics(source)[0]);
    failOnDiagnostic(program.getSemanticDiagnostics(source)[0]);
  }
  if (!exportName) return;
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(screenFile)!;
  const screenModule = checker.getSymbolAtLocation(source);
  const symbol =
    screenModule &&
    checker.getExportsOfModule(screenModule).find((s) => s.name === exportName);
  if (!symbol) throw new Error(`Missing named export "${exportName}".`);
  const type = checker.getTypeOfSymbolAtLocation(symbol, source);
  if (
    !type.getCallSignatures().length &&
    !type.getConstructSignatures().length
  ) {
    throw new Error(`"${exportName}" must be a component value.`);
  }
}

// Deleting an Artboard should not invalidate another screen or consumer.
// Check static references, including re-exports, dynamic imports and @/ paths.
export function assertUnsharedSource(dir: string, slug: string) {
  const src = path.dirname(dir);
  const target = screenPath(dir, slug).slice(0, -4);
  for (const file of ts.sys.readDirectory(src, [
    ".ts",
    ".tsx",
    ".js",
    ".jsx",
    ".mts",
    ".mjs",
  ])) {
    if (
      path.resolve(file) === path.join(dir, "manifest.ts") ||
      path.resolve(file) === target + ".tsx"
    )
      continue;
    const source = fs.readFileSync(file, "utf8");
    if (!source.includes(slug)) continue;
    const { importedFiles } = ts.preProcessFile(source, true, true);
    for (const { fileName } of importedFiles) {
      const resolved = fileName.startsWith("@/")
        ? path.resolve(src, fileName.slice(2))
        : path.resolve(path.dirname(file), fileName);
      if (resolved.replace(/\.[tj]sx?$/, "") === target) {
        throw new Error(
          `Cannot remove "${slug}". Still referenced in ${path.relative(src, file)}.`,
        );
      }
    }
  }
}

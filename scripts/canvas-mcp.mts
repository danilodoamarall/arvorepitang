#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { pathToFileURL } from "node:url";
import {
  parseManifest,
  screenBinding,
  upsertManifest,
  deleteFromManifest,
} from "./canvas-mcp-manifest.mts";
import { commitPair, readPair, withWorkspace } from "./canvas-mcp-storage.mts";
import {
  assertUnsharedSource,
  validatePair,
} from "./canvas-mcp-validation.mts";

import { readSession } from "../src/components/canvas/studio-session.ts";

const SERVER_INFO = {
  name: "canvas-ui-studio",
  version: "1.2.0",
};

const PROTOCOL_VERSION = "2024-11-05";

const DEVICE_DIMS: Record<string, { width: number; height: number }> = {
  desktop: { width: 1280, height: 800 },
  tablet: { width: 768, height: 960 },
  mobile: { width: 390, height: 780 },
  card: { width: 480, height: 420 },
};

const VALID_DEVICES = new Set<string>(Object.keys(DEVICE_DIMS));
const VALID_THEMES = new Set<string>(["inherit", "light", "dark"]);
const MIN_WIDTH = 240;
const MIN_HEIGHT = 180;
const MAX_DIMENSION = 8192;

const WRAP_EFFECTS = [
  "liquid",
  "glass",
  "blaze",
  "force-field",
  "asciify",
  "canvas",
  "cloth",
  "clouds",
  "frost",
  "shatter",
  "ripple",
  "glitch",
  "vhs",
  "bubble",
  "displacement",
  "droplets",
  "grid",
  "hex-float",
  "magnify",
  "retro-dither",
  "glyph-rain",
  "decrypt-reveal",
  "particle-reveal",
  "heatmap-reveal",
] as const;

const VALID_WRAP_EFFECTS = new Set<string>(WRAP_EFFECTS);

export interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string };
}

export function sanitizeSlug(raw: unknown): string {
  if (typeof raw !== "string") {
    throw new Error("Artboard id must be a non-empty string.");
  }
  const slug = raw.trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error(
      `Invalid artboard id "${raw}". Use kebab-case ASCII letters or digits.`,
    );
  }
  return slug;
}

/**
 * Produces a guaranteed-valid TypeScript/JSX identifier from any valid slug.
 * Slugs starting with a digit (e.g. "123") receive an "Artboard" prefix so
 * generated TSX exports and imports remain syntactically valid.
 */
export function toComponentName(slug: string): string {
  const pascal = slug
    .split("-")
    .map((part) => (part ? part[0]!.toUpperCase() + part.slice(1) : ""))
    .join("");
  const base = /^[A-Za-z_$]/.test(pascal) ? pascal : `Artboard${pascal}`;
  const name = `${base}Screen`;
  if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name)) {
    throw new Error(`Could not derive a valid TSX identifier from "${slug}".`);
  }
  return name;
}

function validateDevice(raw: unknown, fallback?: string): string {
  if (raw === undefined) {
    return fallback ?? "desktop";
  }
  if (typeof raw !== "string" || !VALID_DEVICES.has(raw)) {
    throw new Error(
      `Invalid device "${String(raw)}". Expected one of: ${[...VALID_DEVICES].join(", ")}.`,
    );
  }
  return raw;
}

function validateDimension(
  raw: unknown,
  label: "width" | "height",
  min: number,
  fallback: number,
): number {
  if (raw === undefined) return fallback;
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    throw new Error(
      `${label} must be a finite number (received ${JSON.stringify(raw)}).`,
    );
  }
  const rounded = Math.round(raw);
  if (rounded < min || rounded > MAX_DIMENSION) {
    throw new Error(
      `${label} must be between ${min} and ${MAX_DIMENSION} (received ${rounded}).`,
    );
  }
  return rounded;
}

function validateEffectArg(
  args: Record<string, unknown>,
  existingEffect?: string,
): string | undefined {
  if (!("effectSlug" in args) || args.effectSlug === undefined) {
    return existingEffect;
  }
  if (args.effectSlug === null || args.effectSlug === "") {
    return undefined;
  }
  if (
    typeof args.effectSlug !== "string" ||
    !VALID_WRAP_EFFECTS.has(args.effectSlug)
  ) {
    throw new Error(
      `Invalid effectSlug "${String(args.effectSlug)}". Call list_effects for valid wrap effect slugs.`,
    );
  }
  return args.effectSlug;
}

function validateDefaultThemeArg(
  args: Record<string, unknown>,
  existingTheme?: string,
): string | undefined {
  if (!("defaultTheme" in args) || args.defaultTheme === undefined) {
    return existingTheme;
  }
  if (args.defaultTheme === null || args.defaultTheme === "") {
    return undefined;
  }
  if (
    typeof args.defaultTheme !== "string" ||
    !VALID_THEMES.has(args.defaultTheme)
  ) {
    throw new Error(
      `Invalid defaultTheme "${String(args.defaultTheme)}". Expected one of: inherit, light, dark.`,
    );
  }
  return args.defaultTheme;
}

function validateNameArg(
  args: Record<string, unknown>,
  existingName?: string,
): string {
  if (!("name" in args) || args.name === undefined) {
    if (existingName) return existingName;
    throw new Error("Artboard name must be a non-empty string.");
  }
  if (typeof args.name !== "string" || args.name.trim().length === 0) {
    throw new Error("Artboard name must be a non-empty string.");
  }
  return args.name.trim();
}

function validateDescriptionArg(
  args: Record<string, unknown>,
  existingDescription?: string,
): string | undefined {
  if (!("description" in args) || args.description === undefined) {
    return existingDescription;
  }
  if (args.description === null || args.description === "") {
    return undefined;
  }
  if (typeof args.description !== "string") {
    throw new Error("Artboard description must be a string.");
  }
  return args.description;
}

export const MCP_TOOLS = [
  {
    name: "get_selection",
    description:
      "Read the resolved selection, related review notes and connections from the locally connected Canvas tab. For a Mirror use node.sourceId to read the shared React source. Returns node:null when nothing is selected.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_canvas_document",
    description:
      "Read the locally connected Canvas document with resolved Artboards, Mirrors, Shapes, notes and links. No image bytes or source files. Requires Connect MCP in the local editor.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_basic_info",
    description:
      "Return Canvas Studio manifest info, registered artboards, screen directory, and live URL. Note: reads src/canvas-screens/manifest.ts (not unsaved browser localStorage overrides).",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "list_artboards",
    description:
      "List all artboards registered in src/canvas-screens/manifest.ts with dimensions, device preset, theme default, and active Canvas UI effect.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_artboard_source",
    description:
      "Read the real TSX source code of a Canvas Studio artboard screen.",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        id: {
          type: "string",
          description: "Artboard kebab-case slug (e.g. hero-studio)",
        },
      },
    },
  },
  {
    name: "write_html_artboard",
    description:
      "Create or update a live HTML/Tailwind artboard in src/canvas-screens/screens/<id>.tsx and manifest.ts. Updates metadata selectively when the id already exists; pass effectSlug: null to remove an effect.",
    inputSchema: {
      type: "object",
      required: ["id", "html"],
      properties: {
        id: { type: "string", description: "Kebab-case artboard slug" },
        name: {
          type: "string",
          description: "Display title. Required for new artboards.",
        },
        html: {
          type: "string",
          description: "HTML/Tailwind markup rendered inside the artboard",
        },
        description: { type: ["string", "null"] },
        device: {
          type: "string",
          enum: ["desktop", "tablet", "mobile", "card"],
        },
        width: { type: "number" },
        height: { type: "number" },
        defaultTheme: {
          type: ["string", "null"],
          enum: ["inherit", "light", "dark", null],
        },
        effectSlug: {
          type: ["string", "null"],
          description:
            "Optional Canvas UI wrap effect slug (e.g. liquid, glass, vhs), or null to remove",
        },
      },
    },
  },
  {
    name: "create_artboard",
    description:
      "Create or update a validated TSX React artboard screen in src/canvas-screens/screens/<id>.tsx and register/update it in manifest.ts. Validates TSX syntax and required named export before writing.",
    inputSchema: {
      type: "object",
      required: ["id", "code"],
      properties: {
        id: { type: "string" },
        name: { type: "string", description: "Required for new artboards" },
        code: {
          type: "string",
          description:
            "Complete TSX file exporting the named *Screen component",
        },
        description: { type: ["string", "null"] },
        device: {
          type: "string",
          enum: ["desktop", "tablet", "mobile", "card"],
        },
        width: { type: "number" },
        height: { type: "number" },
        defaultTheme: {
          type: ["string", "null"],
          enum: ["inherit", "light", "dark", null],
        },
        effectSlug: { type: ["string", "null"] },
      },
    },
  },
  {
    name: "delete_artboard",
    description:
      "Delete a registered Artboard and its exclusively bound screen file. Refuses shared or unregistered sources.",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: { id: { type: "string" } },
    },
  },
  {
    name: "list_effects",
    description:
      "List all Canvas UI WebGL/WebGPU wrap effects that can be attached to artboards.",
    inputSchema: { type: "object", properties: {} },
  },
] as const;

function textResult(data: unknown) {
  return {
    content: [
      {
        type: "text",
        text: typeof data === "string" ? data : JSON.stringify(data, null, 2),
      },
    ],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

// The original in-process helper also accepts plain method/id records.
// The wire parser below always requires the JSON-RPC version.
export function handleMcpRequest(
  req: JsonRpcRequest,
  rootDir = process.cwd(),
): JsonRpcResponse | null {
  return dispatch(isRecord(req) ? { jsonrpc: "2.0", ...req } : req, rootDir);
}

function dispatch(req: unknown, rootDir: string): JsonRpcResponse | null {
  if (
    !isRecord(req) ||
    req.jsonrpc !== "2.0" ||
    typeof req.method !== "string" ||
    ("id" in req &&
      typeof req.id !== "string" &&
      !(typeof req.id === "number" && Number.isSafeInteger(req.id)))
  ) {
    return {
      jsonrpc: "2.0",
      id: null,
      error: { code: -32600, message: "Invalid Request" },
    };
  }
  if (!("id" in req)) return null;
  const id = req.id as string | number;
  const invalidParams: JsonRpcResponse = {
    jsonrpc: "2.0",
    id,
    error: { code: -32602, message: "Invalid params" },
  };
  if (req.params !== undefined && !isRecord(req.params)) return invalidParams;
  try {
    if (req.method === "ping") return { jsonrpc: "2.0", id, result: {} };
    if (req.method === "initialize") {
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: {} },
          serverInfo: SERVER_INFO,
        },
      };
    }

    if (req.method === "tools/list") {
      return {
        jsonrpc: "2.0",
        id,
        result: { tools: MCP_TOOLS },
      };
    }

    if (req.method !== "tools/call")
      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: `Method not found: ${req.method}` },
      };
    const params = req.params;
    if (
      !params ||
      typeof params.name !== "string" ||
      (params.arguments !== undefined && !isRecord(params.arguments))
    )
      return invalidParams;
    const name = params.name;
    const args = params.arguments ?? {};
    if (name === "get_selection" || name === "get_canvas_document") {
      return {
        jsonrpc: "2.0",
        id,
        result: textResult(readSession(rootDir, name === "get_selection")),
      };
    }
    if (name === "list_effects") {
      return {
        jsonrpc: "2.0",
        id,
        result: textResult({
          renderers: ["webgl", "webgpu"],
          frameworks: ["react", "vue", "svelte", "solid", "preact", "vanilla"],
          wrapEffects: WRAP_EFFECTS,
        }),
      };
    }

    if (!MCP_TOOLS.some((tool) => tool.name === name))
      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: `Unknown tool: ${name}` },
      };
    return withWorkspace<JsonRpcResponse>(rootDir, (dir) => {
      if (name === "get_basic_info") {
        const content = fs.readFileSync(path.join(dir, "manifest.ts"), "utf8");
        const artboards = parseManifest(content).entries;
        return {
          jsonrpc: "2.0",
          id,
          result: textResult({
            studioUrl: "http://localhost:3000/canvas",
            sourceOfTruth: "manifest",
            note: "Reads and updates src/canvas-screens/manifest.ts and screen files. Use get_selection or get_canvas_document for browser edits after Connect MCP.",
            screensDir: "src/canvas-screens/screens",
            manifestPath: "src/canvas-screens/manifest.ts",
            artboardCount: artboards.length,
            artboards: artboards.map((a) => ({
              id: a.id,
              name: a.name,
              device: a.device,
              size: `${a.width}x${a.height}`,
              defaultTheme: a.defaultTheme ?? "inherit",
              effect: a.effect ?? null,
            })),
            availableWrapEffects: WRAP_EFFECTS.length,
          }),
        };
      }

      if (name === "list_artboards") {
        const content = fs.readFileSync(path.join(dir, "manifest.ts"), "utf8");
        const artboards = parseManifest(content).entries.map((entry) => ({
          id: entry.id,
          name: entry.name,
          description: entry.description,
          device: entry.device,
          x: entry.x,
          y: entry.y,
          width: entry.width,
          height: entry.height,
          defaultTheme: entry.defaultTheme ?? "inherit",
          effect: entry.effect ?? null,
          filePath: `src/canvas-screens/screens/${entry.id}.tsx`,
        }));
        return { jsonrpc: "2.0", id, result: textResult(artboards) };
      }

      const slug = sanitizeSlug(args.id);
      const before = readPair(dir, slug);
      const manifest = parseManifest(before.manifest);
      const existingEntry = manifest.entries.find((e) => e.id === slug);
      const filePath = `src/canvas-screens/screens/${slug}.tsx`;
      if (name === "get_artboard_source") {
        screenBinding(manifest, slug, false);
        if (before.screen === null)
          throw new Error(`Missing screen: ${filePath}`);
        return {
          jsonrpc: "2.0",
          id,
          result: textResult({ id: slug, filePath, code: before.screen }),
        };
      }
      if (name === "delete_artboard") {
        const next = deleteFromManifest(manifest, slug);
        if (before.screen === null)
          throw new Error(`Missing screen: ${filePath}`);
        assertUnsharedSource(dir, slug);
        validatePair(dir, slug, next, null);
        commitPair(dir, {
          slug,
          before,
          after: { screen: null, manifest: next },
        });
        return {
          jsonrpc: "2.0",
          id,
          result: textResult({ ok: true, deleted: slug }),
        };
      }
      if (!existingEntry && before.screen !== null)
        throw new Error(`Unregistered screen already exists: ${filePath}`);
      const compName = existingEntry
        ? screenBinding(manifest, slug).exportedName
        : toComponentName(slug);
      const title = validateNameArg(args, existingEntry?.name);
      const description = validateDescriptionArg(
        args,
        existingEntry?.description,
      );
      const device = validateDevice(args.device, existingEntry?.device);
      const deviceDims = DEVICE_DIMS[device]!;
      const changedPreset = existingEntry?.device !== device;
      const fallbackWidth = changedPreset
        ? deviceDims.width
        : (existingEntry?.width ?? deviceDims.width);
      const fallbackHeight = changedPreset
        ? deviceDims.height
        : (existingEntry?.height ?? deviceDims.height);
      const width = validateDimension(
        args.width,
        "width",
        MIN_WIDTH,
        fallbackWidth,
      );
      const height = validateDimension(
        args.height,
        "height",
        MIN_HEIGHT,
        fallbackHeight,
      );
      const effectSlug = validateEffectArg(args, existingEntry?.effect);
      const defaultTheme = validateDefaultThemeArg(
        args,
        existingEntry?.defaultTheme,
      );

      let screenSource: string;
      if (name === "write_html_artboard") {
        if (typeof args.html !== "string" || args.html.trim().length === 0) {
          throw new Error(`HTML content for "${slug}" cannot be empty.`);
        }
        screenSource = `"use client";\n\nconst HTML = ${JSON.stringify(args.html)};\n\nexport function ${compName}() {\n  return (\n    <div\n      data-canvas-screen="${slug}"\n      className="size-full overflow-y-auto bg-background text-foreground"\n      dangerouslySetInnerHTML={{ __html: HTML }}\n    />\n  );\n}\n`;
      } else {
        if (typeof args.code !== "string" || !args.code.trim())
          throw new Error("Expected a nonempty TSX file.");
        screenSource = args.code;
      }

      const { next, entry, updated } = upsertManifest(manifest, {
        id: slug,
        name: title,
        description,
        device,
        width,
        height,
        defaultTheme,
        effectSlug,
        compName,
      });
      validatePair(dir, slug, next, screenSource, compName);
      commitPair(dir, {
        slug,
        before,
        after: { screen: screenSource, manifest: next },
      });
      return {
        jsonrpc: "2.0",
        id,
        result: textResult({
          ok: true,
          id: entry.id,
          componentName: compName,
          name: entry.name,
          description: entry.description ?? null,
          device: entry.device,
          x: entry.x,
          y: entry.y,
          width: entry.width,
          height: entry.height,
          defaultTheme: entry.defaultTheme ?? "inherit",
          effect: entry.effect ?? null,
          filePath,
          updated,
        }),
      };
    });
  } catch (error) {
    return {
      jsonrpc: "2.0",
      id,
      error: {
        code: -32000,
        message: error instanceof Error ? error.message : String(error),
      },
    };
  }
}

const isMain =
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMain) {
  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });
  rl.on("line", (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const res = dispatch(JSON.parse(trimmed), process.cwd());
      if (res) {
        process.stdout.write(`${JSON.stringify(res)}\n`);
      }
    } catch (error) {
      process.stdout.write(
        `${JSON.stringify({
          jsonrpc: "2.0",
          id: null,
          error: {
            code: -32700,
            message: error instanceof Error ? error.message : "Parse error",
          },
        })}\n`,
      );
    }
  });
}

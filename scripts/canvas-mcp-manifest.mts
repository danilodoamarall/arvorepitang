import ts from "typescript";

interface Entry {
  node: ts.ObjectLiteralExpression;
  id: string;
  name: string;
  description?: string;
  device: string;
  x: number;
  y: number;
  width: number;
  height: number;
  defaultTheme?: string;
  effect?: string;
  componentName: string;
}

function arrayOf(sf: ts.SourceFile, name: string) {
  for (const statement of sf.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const decl of statement.declarationList.declarations) {
      if (!ts.isIdentifier(decl.name) || decl.name.text !== name) continue;
      let expr = decl.initializer;
      while (
        expr &&
        (ts.isAsExpression(expr) ||
          ts.isSatisfiesExpression(expr) ||
          ts.isParenthesizedExpression(expr))
      )
        expr = expr.expression;
      if (!expr || !ts.isArrayLiteralExpression(expr))
        throw new Error(`Expected a static ${name} array.`);
      return expr;
    }
  }
}

function field(object: ts.ObjectLiteralExpression, key: string) {
  return object.properties.find(
    (p): p is ts.PropertyAssignment =>
      ts.isPropertyAssignment(p) &&
      (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) &&
      p.name.text === key,
  );
}

function asObject(node: ts.Expression) {
  if (
    !ts.isObjectLiteralExpression(node) ||
    node.properties.some(
      (p) =>
        ts.isSpreadAssignment(p) ||
        (p.name && ts.isComputedPropertyName(p.name)),
    )
  ) {
    throw new Error("Expected a static object in the Canvas manifest.");
  }
  return node;
}

function text(object: ts.ObjectLiteralExpression, key: string) {
  const expr = field(object, key)?.initializer;
  if (!expr) return undefined;
  if (!ts.isStringLiteralLike(expr))
    throw new Error(`Expected a literal ${key} in the Canvas manifest.`);
  return expr.text;
}

function number(object: ts.ObjectLiteralExpression, key: string) {
  const expr = field(object, key)?.initializer;
  if (expr && ts.isNumericLiteral(expr)) return Number(expr.text);
  if (
    expr &&
    ts.isPrefixUnaryExpression(expr) &&
    expr.operator === ts.SyntaxKind.MinusToken &&
    ts.isNumericLiteral(expr.operand)
  ) {
    return -Number(expr.operand.text);
  }
  throw new Error(`Expected a numeric ${key} in the Canvas manifest.`);
}

export function parseManifest(source: string) {
  const sf = ts.createSourceFile(
    "manifest.ts",
    source,
    ts.ScriptTarget.Latest,
    true,
  );
  const array = arrayOf(sf, "CANVAS_ARTBOARDS");
  if (!array) throw new Error("Missing CANVAS_ARTBOARDS array.");
  const ids = new Set<string>();
  const entries: Entry[] = array.elements.map((item) => {
    const node = asObject(item);
    const id = text(node, "id");
    const component = field(node, "Component")?.initializer;
    if (!id || ids.has(id) || !component || !ts.isIdentifier(component)) {
      throw new Error(
        "An Artboard must have a unique id and a component binding.",
      );
    }
    ids.add(id);
    const effect = field(node, "effect")?.initializer;
    return {
      node,
      id,
      componentName: component.text,
      name: text(node, "name") ?? id,
      device: text(node, "device") ?? "desktop",
      description: text(node, "description"),
      defaultTheme: text(node, "defaultTheme"),
      effect: effect && text(asObject(effect), "slug"),
      x: number(node, "x"),
      y: number(node, "y"),
      width: number(node, "width"),
      height: number(node, "height"),
    };
  });
  return { sf, array, entries };
}

type Manifest = ReturnType<typeof parseManifest>;

// An id alone is never authority to overwrite or delete a file. Resolve the
// local binding (including aliases) to one named import of the expected TSX.
export function screenBinding(
  manifest: Manifest,
  id: string,
  exclusive = true,
) {
  const entry = manifest.entries.find((e) => e.id === id);
  if (!entry) throw new Error(`Unknown Artboard "${id}".`);
  const imports = manifest.sf.statements.filter(
    (s): s is ts.ImportDeclaration =>
      ts.isImportDeclaration(s) &&
      ts.isStringLiteral(s.moduleSpecifier) &&
      s.moduleSpecifier.text.replace(/\.tsx$/, "") === "./screens/" + id,
  );
  const statement = imports[0];
  const clause = statement?.importClause;
  const bindings = clause?.namedBindings;
  if (
    imports.length !== 1 ||
    !clause ||
    clause.isTypeOnly ||
    !bindings ||
    !ts.isNamedImports(bindings)
  ) {
    throw new Error(`No unambiguous screen import for "${id}".`);
  }
  const binding = bindings.elements.find(
    (e) => !e.isTypeOnly && e.name.text === entry.componentName,
  );
  if (!binding) throw new Error(`Mismatched component import for "${id}".`);
  if (
    exclusive &&
    (clause.name ||
      bindings.elements.length !== 1 ||
      manifest.entries.some(
        (other) =>
          other !== entry && other.componentName === entry.componentName,
      ))
  ) {
    throw new Error(`Screen "${id}" is shared. Detach other references first.`);
  }
  return {
    statement,
    entry,
    exportedName: (binding.propertyName ?? binding.name).text,
  };
}

interface Edit {
  start: number;
  end: number;
  value: string;
}

function apply(source: string, edits: Edit[]) {
  return edits
    .sort((a, b) => b.start - a.start || b.end - a.end)
    .reduce((s, e) => s.slice(0, e.start) + e.value + s.slice(e.end), source);
}

// Consume only the actual punctuation token. A comment before a comma may
// contain punctuation of its own and still belongs to the surrounding source.
function remove(node: ts.Node, edits: Edit[]) {
  edits.push({ start: node.getStart(), end: node.end, value: "" });
  const scanner = ts.createScanner(
    ts.ScriptTarget.Latest,
    true,
    ts.LanguageVariant.Standard,
    node.getSourceFile().text,
  );
  scanner.setTextPos(node.end);
  if (scanner.scan() === ts.SyntaxKind.CommaToken) {
    edits.push({
      start: scanner.getTokenPos(),
      end: scanner.getTextPos(),
      value: "",
    });
  }
}

function append(
  container: ts.ArrayLiteralExpression,
  value: string,
  edits: Edit[],
) {
  const entries = container.elements;
  const at = container.end - 1;
  const line = container.getSourceFile().text[at - 1] === "\n" ? "" : "\n";
  edits.push({ start: at, end: at, value: line + value + ",\n" });
  if (entries.length && !entries.hasTrailingComma) {
    // At equal offsets the comma must precede the inserted text.
    const position = entries[entries.length - 1]!.end;
    edits.push({ start: position, end: position, value: "," });
  }
}

function formatArtboardEntry(
  entry: Proposed & { x: number; y: number },
): string {
  const lines = [
    "  {",
    `    id: ${JSON.stringify(entry.id)},`,
    `    name: ${JSON.stringify(entry.name)},`,
  ];
  if (entry.description) {
    lines.push(`    description: ${JSON.stringify(entry.description)},`);
  }
  lines.push(`    device: ${JSON.stringify(entry.device)},`);
  lines.push(`    x: ${entry.x},`);
  lines.push(`    y: ${entry.y},`);
  lines.push(`    width: ${entry.width},`);
  lines.push(`    height: ${entry.height},`);
  if (entry.defaultTheme) {
    lines.push(`    defaultTheme: ${JSON.stringify(entry.defaultTheme)},`);
  }
  if (entry.effectSlug) {
    lines.push(`    effect: { slug: ${JSON.stringify(entry.effectSlug)} },`);
  }
  lines.push(`    Component: ${entry.compName},`);
  lines.push("  }");
  return lines.join("\n");
}

interface Proposed {
  id: string;
  name: string;
  device: string;
  width: number;
  height: number;
  description?: string;
  defaultTheme?: string;
  effectSlug?: string;
  compName: string;
}

const metadata = [
  "name",
  "description",
  "device",
  "width",
  "height",
  "defaultTheme",
] as const;

export function upsertManifest(manifest: Manifest, spec: Proposed) {
  const { sf, entries, array } = manifest;
  const target = entries.find((e) => e.id === spec.id);
  const edits: Edit[] = [];
  if (target) {
    // Change only requested initializers. Hand-written props, snippets,
    // comments, aliases and unrelated fields stay byte-for-byte intact.
    const missing: string[] = [];
    const set = (key: string, value: string | undefined) => {
      const prop = field(target.node, key);
      if (!prop) {
        if (value !== undefined) missing.push(`    ${key}: ${value}`);
      } else if (value === undefined) {
        remove(prop, edits);
      } else {
        edits.push({
          start: prop.initializer.getStart(),
          end: prop.initializer.end,
          value,
        });
      }
    };
    for (const key of metadata) {
      if (target[key] !== spec[key]) set(key, JSON.stringify(spec[key]));
    }
    if (target.effect !== spec.effectSlug) {
      set(
        "effect",
        spec.effectSlug
          ? `{ slug: ${JSON.stringify(spec.effectSlug)} }`
          : undefined,
      );
      // usesEffects describes effects used *inside* the screen. The wrapper
      // is added separately by projectArtboardForExport.
    }
    if (missing.length) {
      const at = target.node.getStart() + 1;
      edits.push({
        start: at,
        end: at,
        value: "\n" + missing.join(",\n") + ",",
      });
    }
  } else {
    const x =
      entries.reduce(
        (right, item) => Math.max(right, item.x + item.width),
        -60,
      ) + 100;
    const entry = formatArtboardEntry({ ...spec, x, y: 40 });
    append(array, entry, edits);
    // Keep a directive prologue such as "use client" in front of imports.
    const start =
      sf.statements
        .find(
          (s) =>
            !ts.isExpressionStatement(s) || !ts.isStringLiteral(s.expression),
        )
        ?.getStart() ?? 0;
    edits.push({
      start,
      end: start,
      value: `import { ${spec.compName} } from "./screens/${spec.id}";\n`,
    });
  }
  const next = apply(sf.text, edits);
  const result = parseManifest(next);
  const { entry, exportedName } = screenBinding(result, spec.id);
  if (
    exportedName !== spec.compName ||
    entry.effect !== spec.effectSlug ||
    metadata.some((key) => entry[key] !== spec[key])
  ) {
    throw new Error("Staged Artboard does not match the requested metadata.");
  }
  return { next, entry, updated: !!target };
}

export function deleteFromManifest(manifest: Manifest, id: string) {
  const { statement, entry } = screenBinding(manifest, id);
  const edits: Edit[] = [
    { start: statement.getStart(), end: statement.end, value: "" },
  ];
  remove(entry.node, edits);
  for (const flow of arrayOf(manifest.sf, "CANVAS_FLOWS")?.elements ?? []) {
    const obj = asObject(flow);
    if (text(obj, "fromId") === id || text(obj, "toId") === id)
      remove(obj, edits);
  }
  const next = apply(manifest.sf.text, edits);
  const result = parseManifest(next);
  if (result.entries.some((e) => e.id === id))
    throw new Error(`Failed to detach "${id}".`);
  return next;
}

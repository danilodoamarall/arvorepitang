import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";

export class ArtboardPortalError extends Error {}

// Screen code runs in the Studio document. A container alone is insufficient
// for global modal managers that hide siblings or lock document scrolling.
// This catches common authoring mistakes. Screens still need to be trusted.
export function assertArtboardPortalPolicy(source: string, filename: string) {
  const file = ts.createSourceFile(
    filename,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const forbidden = new Set(["Portal", "createPortal", "showModal"]);
  for (const statement of file.statements) {
    if (!ts.isImportDeclaration(statement)) continue;
    const bindings = statement.importClause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    const moduleName = ts.isStringLiteral(statement.moduleSpecifier)
      ? statement.moduleSpecifier.text
      : "";
    for (const element of bindings.elements) {
      const original = (element.propertyName ?? element.name).text;
      if (
        forbidden.has(original) ||
        (/\/ui\/(select|tooltip)$/.test(moduleName) &&
          ["SelectContent", "TooltipContent"].includes(original))
      ) {
        forbidden.add(element.name.text);
      }
    }
  }

  function visit(node: ts.Node) {
    let target: ts.Node | undefined;
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node))
      target = node.tagName;
    else if (ts.isCallExpression(node)) target = node.expression;
    else if (ts.isPropertyAccessExpression(node)) target = node;
    else if (ts.isElementAccessExpression(node))
      target = node.argumentExpression;
    else if (ts.isBindingElement(node)) target = node.propertyName ?? node.name;
    if (target) {
      const name = ts.isPropertyAccessExpression(target) ? target.name : target;
      if (
        (ts.isIdentifier(name) || ts.isStringLiteral(name)) &&
        forbidden.has(name.text)
      ) {
        const { line } = file.getLineAndCharacterOfPosition(
          target.getStart(file),
        );
        throw new ArtboardPortalError(
          `${filename}:${line + 1} — ${target.getText(file)} can block the Studio. ` +
            "Use ArtboardDialog or ArtboardPortal from @/components/canvas/artboard-portal. " +
            "See src/canvas-screens/README.md.",
        );
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  for (const directory of ["screens", "kits"]) {
    const base = path.resolve(
      import.meta.dirname,
      "../src/canvas-screens",
      directory,
    );
    for (const filename of fs.readdirSync(base, {
      recursive: true,
      encoding: "utf8",
    })) {
      if (!/\.[jt]sx?$/.test(filename)) continue;
      const file = path.join(base, filename);
      assertArtboardPortalPolicy(
        fs.readFileSync(file, "utf8"),
        path.relative(process.cwd(), file),
      );
    }
  }
}

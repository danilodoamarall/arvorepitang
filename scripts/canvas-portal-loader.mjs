import path from "node:path";
import ts from "typescript";
import {
  ArtboardPortalError,
  assertArtboardPortalPolicy,
} from "./canvas-portal-policy.mts";

// Fast Refresh can receive direct edits after predev. Keep the incompatible
// module out of the document and display the diagnostic on just its Artboard.
// Production checks run separately and always fail on the same diagnostic.
export default function checkScreen(source) {
  const filename = path.basename(this.resourcePath);
  try {
    assertArtboardPortalPolicy(source, filename);
    return source;
  } catch (error) {
    if (!(error instanceof ArtboardPortalError)) throw error;
    const file = ts.createSourceFile(
      filename,
      source,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    const names = new Set();
    for (const statement of file.statements) {
      if (
        ts.isExportDeclaration(statement) &&
        statement.exportClause &&
        ts.isNamedExports(statement.exportClause)
      ) {
        for (const element of statement.exportClause.elements)
          names.add(element.name.text);
      } else if (
        statement.modifiers?.some(
          (modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword,
        )
      ) {
        if (
          statement.modifiers.some(
            (modifier) => modifier.kind === ts.SyntaxKind.DefaultKeyword,
          )
        ) {
          names.add("default");
        } else if (ts.isFunctionDeclaration(statement) && statement.name) {
          names.add(statement.name.text);
        } else if (ts.isVariableStatement(statement)) {
          for (const { name } of statement.declarationList.declarations) {
            if (ts.isIdentifier(name)) names.add(name.text);
          }
        }
      }
    }
    if (!names.size || file.parseDiagnostics.length) throw error;
    const aliases = Array.from(names, (name) => `BlockedScreen as ${name}`);
    return `"use client";
      function BlockedScreen() {
        return <p role="alert" className="p-4 break-words">{${JSON.stringify(error.message)}}</p>;
      }
      export { ${aliases.join(", ")} };`;
  }
}

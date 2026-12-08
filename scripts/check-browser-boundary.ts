import { readdir } from "node:fs/promises";
import path from "node:path";
import ts from "typescript";

const failures: string[] = [];
const privateModule =
  /^\$env\/(?:static|dynamic)\/private$|^\$lib\/server(?:\/|$)|(?:^|\/)\+[^/]+\.server(?:\.|$)/;
const networkApis = new Set(["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "sendBeacon"]);
const referenceRates = path.join("src", "lib", "utils", "exchange-rate.ts");
const serverRoute = /^\+(?:server\.|.*\.server\.)/;

function checkImports(file: ts.SourceFile, label: string) {
  function visit(node: ts.Node) {
    let module: ts.Node | undefined;
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      module = node.moduleSpecifier;
    } else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === "require"))
    ) {
      module = node.arguments[0];
    }
    if (module && ts.isStringLiteralLike(module) && privateModule.test(module.text)) {
      failures.push(`${label}: private module ${module.text} in browser source`);
    }
    if (label !== referenceRates && ts.isIdentifier(node) && networkApis.has(node.text)) {
      const parent = node.parent;
      const propertyKey = ts.isPropertyAssignment(parent) && parent.name === node;
      if (!propertyKey) {
        failures.push(
          `${label}: route public reference requests through a reviewed data module (${node.text})`,
        );
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
}

async function scan(directory: string) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const name = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await scan(name);
      continue;
    }
    if (name.startsWith(path.join("src", "routes") + path.sep) && serverRoute.test(entry.name)) {
      failures.push(`${name}: application routes must be client-side`);
    }
    if (!/\.(?:[cm]?[jt]s|svelte)$/.test(name) || /\.test\.[jt]s$/.test(name)) {
      continue;
    }
    const source = await Bun.file(name).text();
    const scripts = name.endsWith(".svelte")
      ? Array.from(source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi), (match) => match[1])
      : [source];
    for (const script of scripts) {
      checkImports(
        ts.createSourceFile(name, script, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS),
        name,
      );
    }
  }
}

await scan("src");
if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
}

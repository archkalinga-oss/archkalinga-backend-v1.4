import ts from "typescript";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

const sourceRoot =
  process.argv[2] ??
  new URL("../../archkalinga-backend-v1.3/src", import.meta.url).pathname;

const targetRoot = new URL("../src/", import.meta.url).pathname;

function files(root) {
  return readdirSync(root, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? files(join(root, entry.name))
      : entry.name.endsWith(".controller.ts")
        ? [join(root, entry.name)]
        : [],
  );
}

function decorators(node) {
  return ts.canHaveDecorators(node) ? (ts.getDecorators(node) ?? []) : [];
}

function call(node, name) {
  return decorators(node).find(
    (item) =>
      ts.isCallExpression(item.expression) &&
      item.expression.expression.getText() === name,
  )?.expression;
}

function text(node) {
  return node && ts.isStringLiteral(node) ? node.text : "";
}

function routes(root) {
  return files(root).flatMap((file) => {
    const parsed = ts.createSourceFile(
      file,
      readFileSync(file, "utf8"),
      ts.ScriptTarget.Latest,
      true,
    );
    const result = [];
    for (const node of parsed.statements) {
      if (!ts.isClassDeclaration(node)) continue;
      const controller = call(node, "Controller");
      if (!controller) continue;
      const prefix = text(controller.arguments[0]);
      for (const member of node.members) {
        for (const method of ["Get", "Post", "Put", "Patch", "Delete", "Sse"]) {
          const route = call(member, method);
          if (!route) continue;
          const operation = call(member, "ApiOperation");
          const operationId = operation?.arguments[0]?.properties?.find(
            (property) => property.name?.getText() === "operationId",
          )?.initializer;
          result.push({
            method: method === "Sse" ? "GET" : method.toUpperCase(),
            path:
              "/" +
              [prefix, text(route.arguments[0])].filter(Boolean).join("/"),
            operationId: text(operationId),
            file: relative(root, file),
            name: member.name?.getText(),
          });
        }
      }
    }
    return result;
  });
}

const source = routes(sourceRoot),
  target = routes(targetRoot);

const normalize = (path) => path.replace(/:[^/]+/g, ":id");

const excluded = (route) => route.path.includes("/schedule/import/");

const retained = source.filter((route) => !excluded(route));

const match = (a, b) =>
  a.method === b.method && normalize(a.path) === normalize(b.path);

const report = {
  source: source.length,
  retained: retained.length,
  target: target.length,
  missing: retained.filter(
    (route) => !target.some((candidate) => match(route, candidate)),
  ),
  added: target.filter(
    (route) => !source.some((candidate) => match(route, candidate)),
  ),
  routes: target.map((route) => ({
    ...route,
    sourceOperationId:
      source.find((candidate) => match(route, candidate))?.operationId ?? null,
  })),
};

writeFileSync(
  new URL("../docs/api-route-audit.json", import.meta.url),
  JSON.stringify(report, null, 2) + "\n",
);

console.log(
  JSON.stringify(
    {
      source: report.source,
      retained: report.retained,
      target: report.target,
      missing: report.missing,
      added: report.added,
    },
    null,
    2,
  ),
);

import { updateControllerOperation } from './openapi-controller-contracts.mjs';
import { createRequestSchemas } from './openapi-request-schemas.mjs';
import ts from 'typescript';
import { format } from 'prettier';
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../', import.meta.url).pathname;

const baselinePath = join(root, 'docs/api-contract-baseline.json');

const source = process.argv
  .find((argument) => argument.startsWith('--source='))
  ?.slice(9);

if (source) {
  const document = JSON.parse(readFileSync(source, 'utf8'));
  document.info = {
    ...document.info,
    title: 'ArchKalinga backend 1.4',
    version: '1.4',
    description:
      'Selected four-module API contract, with validated caller-controlled list pagination.',
  };
  document.paths = Object.fromEntries(
    Object.entries(document.paths).filter(
      ([path]) => !path.includes('/schedule/import/'),
    ),
  );
  const serialized = JSON.stringify(document)
    .replaceAll('"dashboard",', '')
    .replaceAll(',"dashboard"', '');
  const selected = JSON.parse(serialized);
  const retained = new Set();
  const visit = (value) => {
    if (!value || typeof value !== 'object') return;
    if (value.$ref?.startsWith('#/components/schemas/')) {
      const name = value.$ref.slice(21);
      if (!retained.has(name)) {
        retained.add(name);
        visit(selected.components.schemas[name]);
      }
    }
    for (const child of Object.values(value)) visit(child);
  };
  visit(selected.paths);
  selected.components.schemas = Object.fromEntries(
    Object.entries(selected.components.schemas).filter(([name]) =>
      retained.has(name),
    ),
  );
  const tags = new Set(
    Object.values(selected.paths).flatMap((path) =>
      Object.values(path).flatMap((operation) => operation.tags ?? []),
    ),
  );
  if (selected.tags)
    selected.tags = selected.tags.filter((tag) => tags.has(tag.name));
  writeFileSync(baselinePath, JSON.stringify(selected, null, 2) + '\n');
}

const document = JSON.parse(readFileSync(baselinePath, 'utf8'));

function files(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? files(join(directory, entry.name))
      : entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts')
        ? [join(directory, entry.name)]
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

function literal(node) {
  if (!node) return undefined;
  if (ts.isStringLiteral(node)) return node.text;
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (
    ts.isPrefixUnaryExpression(node) &&
    node.operator === ts.SyntaxKind.MinusToken
  )
    return -literal(node.operand);
  if (node.getText() === 'Number.MIN_VALUE') return Number.MIN_VALUE;
  if (node.kind === ts.SyntaxKind.NullKeyword) return null;
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (ts.isArrayLiteralExpression(node)) return node.elements.map(literal);
  return undefined;
}

const sources = files(join(root, 'src'))
  .map((file) => ({ file, text: readFileSync(file, 'utf8') }))
  .map((entry) => ({
    ...entry,
    parsed: ts.createSourceFile(
      entry.file,
      entry.text,
      ts.ScriptTarget.Latest,
      true,
    ),
  }));

const classes = new Map(
  sources.flatMap((entry) =>
    entry.parsed.statements
      .filter(ts.isClassDeclaration)
      .filter((node) => node.name)
      .map((node) => [node.name.text, node]),
  ),
);

const requestSchemas = createRequestSchemas(classes, {
  call,
  literal,
  aliases: new Map(
    sources.flatMap((entry) =>
      entry.parsed.statements
        .filter(ts.isTypeAliasDeclaration)
        .map((node) => [node.name.text, node.type]),
    ),
  ),
  richDescription: document.components.schemas.TaskDescriptionInput,
});

const sourceOperations = new Set();

const currentPaths = {};

const tags = new Set();

const normalize = (path) =>
  path.replace(/:[^/]+/g, '{}').replace(/\{[^}]+\}/g, '{}');

const operations = new Map(
  Object.entries(document.paths).flatMap(([path, item]) =>
    Object.entries(item).map(([method, operation]) => [
      `${method.toUpperCase()} ${normalize(path)}`,
      operation,
    ]),
  ),
);

for (const entry of sources) {
  let insertions = [];
  for (const node of entry.parsed.statements) {
    if (!ts.isClassDeclaration(node)) continue;
    const controller = call(node, 'Controller');
    if (!controller) continue;
    const prefix = literal(controller.arguments[0]) ?? '';
    for (const member of node.members) {
      for (const method of ['Get', 'Post', 'Put', 'Patch', 'Delete', 'Sse']) {
        const route = call(member, method);
        if (!route) continue;
        const path =
          '/' +
          [prefix, literal(route.arguments[0]) ?? ''].filter(Boolean).join('/');
        const operation = operations.get(
          `${method === 'Sse' ? 'GET' : method.toUpperCase()} ${normalize(path)}`,
        );
        if (!operation)
          throw new Error(`Missing retained API contract: ${method} ${path}`);
        const operationId = literal(
          call(member, 'ApiOperation')?.arguments[0]?.properties?.find(
            (property) => property.name?.getText() === 'operationId',
          )?.initializer,
        );
        if (!operationId && !process.argv.includes('--annotate'))
          throw new Error(
            `Missing response operation identity: ${method} ${path}`,
          );
        if (operationId && operation.operationId !== operationId)
          throw new Error(
            `Operation identity drift: ${method} ${path}: ${operationId} != ${operation.operationId}`,
          );
        const identity = `${method === 'Sse' ? 'GET' : method.toUpperCase()} ${normalize(path)}`;
        if (sourceOperations.has(identity))
          throw new Error(`Duplicate API operation: ${identity}`);
        sourceOperations.add(identity);
        const publicPath = path.replace(/:([^/]+)/g, '{$1}');
        (currentPaths[publicPath] ??= {})[
          method === 'Sse' ? 'get' : method.toLowerCase()
        ] = operation;
        updateControllerOperation({
          operation,
          node,
          member,
          entry,
          root,
          call,
          literal,
          requestSchemas,
          document,
        });
        tags.add(operation.tags[0]);
        if (
          process.argv.includes('--annotate') &&
          !call(member, 'ApiOperation')
        )
          insertions.push({
            at: member.getStart(entry.parsed),
            text: `@ApiOperation({ operationId: ${JSON.stringify(operation.operationId)} })\n`,
          });
      }
    }
  }
  if (insertions.length) {
    let text = entry.text;
    for (const insertion of insertions.sort((a, b) => b.at - a.at))
      text =
        text.slice(0, insertion.at) + insertion.text + text.slice(insertion.at);
    text = "import { ApiOperation } from '@nestjs/swagger';\n" + text;
    writeFileSync(entry.file, text);
  }
}

if (sourceOperations.size !== operations.size) {
  const missing = [...operations.keys()].filter(
    (key) => !sourceOperations.has(key),
  );
  throw new Error(`Stale retained API operations: ${missing.join(', ')}`);
}

document.paths = currentPaths;

document.tags = [...tags].sort().map((name) => ({ name }));

document.components.schemas = {
  ...document.components.schemas,
  ...requestSchemas.schemas,
};

document.components.securitySchemes = {
  ...document.components.securitySchemes,
  bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
  refreshCookie: { type: 'apiKey', in: 'cookie', name: 'refresh' },
  csrfCookie: { type: 'apiKey', in: 'cookie', name: 'csrf' },
};

const output = await format(JSON.stringify(document), { parser: 'json' });

const outputPath = join(root, 'docs/openapi.json');

if (process.argv.includes('--check')) {
  if (
    [outputPath, join(root, 'src/common/http/contracts/openapi.json')].some(
      (file) => readFileSync(file, 'utf8') !== output,
    )
  )
    throw new Error('API contract drift: run npm run api:export');
} else writeFileSync(outputPath, output);

mkdirSync(join(root, 'src/common/http/contracts'), { recursive: true });

if (!process.argv.includes('--check'))
  writeFileSync(join(root, 'src/common/http/contracts/openapi.json'), output);

console.log(
  `Verified ${operations.size} retained API operations; reviewed responses and current controller/DTO request contracts in both Swagger artifacts.`,
);

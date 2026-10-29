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

function queryProperties(name, seen = new Set()) {
  if (seen.has(name)) throw new Error('Circular DTO inheritance');
  seen.add(name);
  const node = classes.get(name);
  if (!node) return new Map();
  const parent = node.heritageClauses
    ?.flatMap((clause) => clause.types)
    .find(Boolean)
    ?.expression.getText();
  const result = parent ? queryProperties(parent, seen) : new Map();
  for (const member of node.members) {
    if (!ts.isPropertyDeclaration(member)) continue;
    const property = member.name.getText();
    const inherited = result.get(property);
    let schema = { ...inherited?.schema };
    for (const type of ['IsString', 'IsUUID', 'IsIn', 'Matches'])
      if (call(member, type)) schema.type = 'string';
    if (call(member, 'IsUUID')) schema.format = 'uuid';
    if (call(member, 'IsInt')) schema.type = 'integer';
    if (call(member, 'IsNumber')) schema.type = 'number';
    if (call(member, 'IsBoolean')) schema.type = 'boolean';
    const enumeration = call(member, 'IsIn');
    if (enumeration) schema.enum = literal(enumeration.arguments[0]);
    for (const [decorator, key] of [
      ['Min', 'minimum'],
      ['Max', 'maximum'],
      ['MinLength', 'minLength'],
      ['MaxLength', 'maxLength'],
    ]) {
      const constraint = call(member, decorator);
      if (constraint) schema[key] = literal(constraint.arguments[0]);
    }
    const initial = literal(member.initializer);
    if (initial !== undefined) schema.default = initial;
    if (Object.keys(schema).length)
      result.set(property, {
        name: property,
        in: 'query',
        required:
          member.exclamationToken !== undefined &&
          !call(member, 'IsOptional') &&
          !call(member, 'ValidateIf') &&
          initial === undefined,
        schema,
      });
  }
  return result;
}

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
        const query = member.parameters?.find(
          (parameter) => call(parameter, 'Query')?.arguments.length === 0,
        );
        const dto = query?.type?.getText();
        if (dto) {
          const properties = queryProperties(dto);
          operation.parameters = (operation.parameters ?? []).filter(
            (parameter) =>
              parameter.in !== 'query' || !properties.has(parameter.name),
          );
          operation.parameters.push(...properties.values());
        }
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

const output = await format(JSON.stringify(document), { parser: 'json' });

const outputPath = join(root, 'docs/openapi.json');

if (process.argv.includes('--check')) {
  if (readFileSync(outputPath, 'utf8') !== output)
    throw new Error('API contract drift: run npm run api:export');
} else writeFileSync(outputPath, output);

mkdirSync(join(root, 'src/common/http/contracts'), { recursive: true });

if (!process.argv.includes('--check'))
  writeFileSync(join(root, 'src/common/http/contracts/openapi.json'), output);

console.log(
  `Verified ${operations.size} retained API operations; request/response baseline and current list query contracts.`,
);

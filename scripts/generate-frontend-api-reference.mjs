import { readFile, writeFile } from 'node:fs/promises';
import { format, resolveConfig } from 'prettier';

const document = JSON.parse(await readFile('docs/openapi.json', 'utf8'));

const methods = new Set([
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'head',
  'options',
]);

const groups = new Map();

const schemaName = (schema) =>
  schema?.$ref?.split('/').at(-1) ?? 'inline; see OpenAPI';

let count = 0;

for (const [path, operations] of Object.entries(document.paths)) {
  for (const [method, operation] of Object.entries(operations)) {
    if (!methods.has(method)) continue;
    count++;
    const group = operation.tags?.join(', ') || 'Other';
    const parameters = [
      ...(operations.parameters ?? []),
      ...(operation.parameters ?? []),
    ];
    const query =
      parameters
        .filter((parameter) => parameter.in === 'query')
        .map(
          (parameter) =>
            `\`${parameter.name}${parameter.required ? '*' : ''}\``,
        )
        .join(', ') || '—';
    const body =
      Object.entries(operation.requestBody?.content ?? {})
        .map(
          ([media, entry]) => `\`${media}\`: \`${schemaName(entry.schema)}\``,
        )
        .join('<br>') || '—';
    const responses = Object.entries(operation.responses ?? {})
      .filter(([status]) => /^2\d\d$/.test(status))
      .map(
        ([status, response]) =>
          `${status}: ${
            Object.entries(response.content ?? {})
              .map(
                ([media, entry]) =>
                  `\`${media}\` / \`${schemaName(entry.schema)}\``,
              )
              .join(', ') || 'no body'
          }`,
      )
      .join('<br>');
    const security = operation.security ?? document.security ?? [];
    const authentication =
      security.length &&
      !security.some((entry) => Object.keys(entry).length === 0)
        ? 'Bearer'
        : 'No bearer requirement¹';
    const row = `| ${method.toUpperCase()} \`${path}\` | \`${operation.operationId}\` | ${authentication} | ${query} | ${body} | ${responses} |`;
    groups.set(group, [...(groups.get(group) ?? []), row]);
  }
}

const markdown = [
  '# Frontend API endpoint reference',
  '',
  `Generated from [openapi.json](openapi.json): **${count} operations**. Regenerate with \`node scripts/generate-frontend-api-reference.mjs\`; verify with \`--check\`.`,
  '',
  'Read [the integration contract](frontend-api-contract.md) first. Schema names below refer to `components.schemas` in OpenAPI; follow those definitions for every field, required property, union, enum and nullable value. Query names marked `*` are required. Path parameters are always required; their types and constraints are in OpenAPI.',
  '',
  '¹ No bearer requirement does not mean unrestricted: refresh/bootstrap require cookies and origin validation, OTP requires its challenge, and authentication endpoints may be throttled. Successful statuses and media types are operation-specific. All normalized JSON errors use `ApiError`; see the integration contract for recovery.',
  '',
  ...[...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([group, rows]) => [
      `## ${group}`,
      '',
      '| Method and route | Operation ID | Authentication | Query parameters | Request media / schema | Success status / media / schema |',
      '| --- | --- | --- | --- | --- | --- |',
      ...rows.sort(),
      '',
    ]),
].join('\n');

const output = await format(markdown, {
  ...(await resolveConfig('docs/frontend-api-endpoints.md')),
  filepath: 'docs/frontend-api-endpoints.md',
});

if (process.argv.includes('--check')) {
  const actual = await readFile('docs/frontend-api-endpoints.md', 'utf8');
  if (actual !== output)
    throw new Error('Frontend endpoint reference is stale; regenerate it.');
} else await writeFile('docs/frontend-api-endpoints.md', output);

console.log(`Verified frontend reference for ${count} API operations.`);

import { readFileSync } from 'node:fs';
import type { ResponseSchema } from './interfaces/response-schema.js';

const document: unknown = JSON.parse(
  readFileSync(
    new URL('../http/contracts/openapi.json', import.meta.url),
    'utf8',
  ),
);

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

if (
  !object(document) ||
  !object(document.components) ||
  !object(document.components.schemas) ||
  !object(document.paths)
)
  throw new Error('Invalid public response contract');

export const responseSchemas = document.components.schemas as Record<
  string,
  ResponseSchema
>;

const operations = new Map<string, ResponseSchema | null>();

for (const path of Object.values(document.paths)) {
  if (!object(path)) continue;
  for (const operation of Object.values(path)) {
    if (
      !object(operation) ||
      typeof operation.operationId !== 'string' ||
      !object(operation.responses)
    )
      continue;
    let selected: ResponseSchema | null = null;
    for (const [status, response] of Object.entries(operation.responses)) {
      if (
        Number(status) < 200 ||
        Number(status) >= 300 ||
        !object(response) ||
        !object(response.content)
      )
        continue;
      const json = response.content['application/json'];
      if (object(json) && object(json.schema)) {
        selected = json.schema as ResponseSchema;
        break;
      }
    }
    operations.set(operation.operationId, selected);
  }
}

export function publicResponseSchema(
  operationId: string,
): ResponseSchema | null | undefined {
  return operations.get(operationId);
}

export function publicResponseOperations(): string[] {
  return [...operations.keys()];
}

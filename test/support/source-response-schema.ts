import { readFile } from 'node:fs/promises';
import { expect } from 'vitest';

interface ResponseSchema {
  $ref?: string;
  type?: string;
  anyOf?: ResponseSchema[];
  allOf?: ResponseSchema[];
  enum?: unknown[];
  properties?: Record<string, ResponseSchema>;
  required?: string[];
  additionalProperties?: boolean | ResponseSchema;
  items?: ResponseSchema;
  format?: string;
}

const definitions = JSON.parse(
  await readFile(
    new URL('../contracts/source-task-response-schemas.json', import.meta.url),
    'utf8',
  ),
) as Record<string, ResponseSchema>;

/** Validate frozen task/source schemas and the deliberately revised request contract, including closed keys. */
function errors(
  schema: ResponseSchema,
  value: unknown,
  path: string,
): string[] {
  if (schema.$ref) {
    const target = definitions[schema.$ref.split('/').at(-1)!];
    if (!target) return [`${path}: unresolved reference`];
    return errors(target, value, path);
  }
  if (schema.anyOf) {
    const branches = schema.anyOf.map((branch) => errors(branch, value, path));
    if (branches.some((branch) => branch.length === 0)) return [];
    return branches.flat();
  }
  if (schema.allOf)
    return schema.allOf.flatMap((branch) => errors(branch, value, path));
  if (schema.enum && !schema.enum.includes(value))
    return [`${path}: unexpected enum value`];
  if (schema.type === 'null')
    return value === null ? [] : [`${path}: expected null`];
  if (schema.type === 'string')
    return typeof value === 'string' &&
      (!schema.format ||
        schema.format !== 'date-time' ||
        !Number.isNaN(Date.parse(value)))
      ? []
      : [`${path}: expected string/date`];
  if (schema.type === 'number' || schema.type === 'integer')
    return typeof value === 'number' &&
      Number.isFinite(value) &&
      (schema.type !== 'integer' || Number.isInteger(value))
      ? []
      : [`${path}: expected number`];
  if (schema.type === 'boolean')
    return typeof value === 'boolean' ? [] : [`${path}: expected boolean`];
  if (schema.type === 'array') {
    if (!Array.isArray(value)) return [`${path}: expected array`];
    return value.flatMap((item, index) =>
      schema.items ? errors(schema.items, item, `${path}[${index}]`) : [],
    );
  }
  if (schema.type === 'object') {
    if (typeof value !== 'object' || value === null || Array.isArray(value))
      return [`${path}: expected object`];
    const object = value as Record<string, unknown>;
    const problems = (schema.required ?? [])
      .filter((key) => !(key in object))
      .map((key) => `${path}.${key}: required`);
    for (const [key, item] of Object.entries(object)) {
      const property = schema.properties?.[key];
      if (property) problems.push(...errors(property, item, `${path}.${key}`));
      else if (schema.additionalProperties === false)
        problems.push(`${path}.${key}: unexpected key`);
      else if (typeof schema.additionalProperties === 'object')
        problems.push(
          ...errors(schema.additionalProperties, item, `${path}.${key}`),
        );
    }
    return problems;
  }
  return [];
}

export function assertSourceResponse(component: string, value: unknown): void {
  const schema = definitions[component];
  expect(schema, component).toBeDefined();
  if (!schema) throw new Error('MISSING_RESPONSE_SCHEMA');
  expect(errors(schema, value, component)).toEqual([]);
}

export function objectBody(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new Error('EXPECTED_OBJECT_RESPONSE');
  return value as Record<string, unknown>;
}

export function stringField(value: unknown, key: string): string {
  const field = objectBody(value)[key];
  if (typeof field !== 'string') throw new Error(`MISSING_STRING_FIELD:${key}`);
  return field;
}

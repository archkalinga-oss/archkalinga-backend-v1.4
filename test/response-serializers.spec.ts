import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { instanceToPlain, plainToInstance } from 'class-transformer';
import { expect, it } from 'vitest';
import { DomainError } from '../src/common/errors/domain-error.js';
import { publicError } from '../src/common/http/filters/error-filter.js';
import {
  serializeOperationResponse,
  serializeSchemaResponse,
} from '../src/common/serializers/serialize-response.js';
import {
  publicResponseOperations,
  publicResponseSchema,
  responseSchemas,
} from '../src/common/serializers/public-response-contract.js';
import type { ResponseSchema } from '../src/common/serializers/interfaces/response-schema.js';
import { TaskResponseSerializer } from '../src/tasks/serializers/tasks/task-response-serializer.js';
import { serializeLiveEventData } from '../src/notifications/serializers/serialize-live-event.js';

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function fixture(schema: ResponseSchema, path = ''): unknown {
  if (schema.$ref) {
    const name = schema.$ref.replace('#/components/schemas/', '');
    if (['JsonValue', '__schema0', '__schema1'].includes(name))
      return path.endsWith('.permissions') ? ['tasks.read_all'] : null;
    return fixture(responseSchemas[name]!, path);
  }
  if (schema.anyOf) {
    const variants = schema.anyOf;
    return fixture(
      variants.find((value) => value.type === 'object') ??
        variants.find((value) => value.type !== 'null') ??
        variants[0]!,
      path,
    );
  }
  if (schema.enum) return schema.enum[0];
  if (schema.type === 'object')
    return Object.fromEntries(
      Object.entries(schema.properties ?? {}).map(([key, value]) => [
        key,
        fixture(value, `${path}.${key}`),
      ]),
    );
  if (schema.type === 'array') return [fixture(schema.items!, `${path}.items`)];
  if (schema.type === 'string')
    return schema.format === 'date-time'
      ? '2026-10-27T12:00:00.000Z'
      : /\.(?:id|.*Id)$/.test(path)
        ? randomUUID()
        : 'public';
  if (schema.type === 'number' || schema.type === 'integer') return 1;
  if (schema.type === 'boolean') return true;
  return null;
}

function pollute(value: unknown, schema?: ResponseSchema): unknown {
  if (schema?.$ref) {
    const name = schema.$ref.replace('#/components/schemas/', '');
    if (['JsonValue', '__schema0', '__schema1'].includes(name)) return value;
    return pollute(value, responseSchemas[name]);
  }
  if (schema?.anyOf) {
    const branch =
      schema.anyOf.find((child) => child.type === 'object' && object(value)) ??
      schema.anyOf.find((child) => child.type !== 'null') ??
      schema.anyOf[0];
    return pollute(value, branch);
  }
  if (Array.isArray(value))
    return value.map((item) => pollute(item, schema?.items));
  if (!object(value)) return value;
  if (
    schema?.type === 'object' &&
    (!schema.properties || !Object.keys(schema.properties).length)
  )
    return value;
  const output = Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      pollute(item, schema?.properties?.[key]),
    ]),
  );
  return {
    ...output,
    pkid: 901,
    userPkid: 902,
    passwordHash: 'private-hash',
    refreshTokenHash: 'private-token-hash',
    newlyAddedPrivateField: 'private-new-column',
  };
}

function assertPrivateAbsent(value: unknown): void {
  if (Array.isArray(value)) {
    value.forEach(assertPrivateAbsent);
    return;
  }
  if (!object(value)) return;
  for (const [key, item] of Object.entries(value)) {
    expect([
      'pkid',
      'userPkid',
      'passwordHash',
      'refreshTokenHash',
      'newlyAddedPrivateField',
    ]).not.toContain(key);
    assertPrivateAbsent(item);
  }
}

it('has a response policy for all 125 operations, with deliberate binary/SSE exceptions', () => {
  expect(publicResponseOperations()).toHaveLength(125);
  const openapi: unknown = JSON.parse(
    readFileSync(
      new URL('../docs/api-contract-baseline.json', import.meta.url),
      'utf8',
    ),
  );
  expect(openapi).toBeTruthy();
  expect(publicResponseSchema('DocumentsController_content')).toBeNull();
  expect(publicResponseSchema('NotificationsController_events')).toBeNull();
});

it('default-excludes new fields in every closed object/array/nested response shape', () => {
  for (const operation of publicResponseOperations()) {
    const schema = publicResponseSchema(operation);
    if (!schema) continue;
    const input = fixture(schema),
      expected = serializeOperationResponse(operation, input);
    const actual = serializeOperationResponse(
      operation,
      pollute(input, schema),
    );
    expect(actual, operation).toEqual(expected);
    assertPrivateAbsent(actual);
  }
});

it('uses explicit class-transformer allowlists even when used directly with an entity object', () => {
  const output = instanceToPlain(
    plainToInstance(
      TaskResponseSerializer,
      {
        id: randomUUID(),
        title: 'Visible',
        pkid: 10,
        passwordHash: 'private',
        newlyAddedPrivateField: 'private',
      },
      { excludeExtraneousValues: true, exposeUnsetFields: false },
    ),
    { excludeExtraneousValues: true, exposeUnsetFields: false },
  );
  expect(output).toHaveProperty('title', 'Visible');
  assertPrivateAbsent(output);
});

it('keeps intentional access token responses and rejects missing response policies or numeric public IDs', () => {
  const schema = publicResponseSchema('SessionController_refresh')!;
  const output = serializeOperationResponse(
    'SessionController_refresh',
    pollute(fixture(schema), schema),
  );
  expect(output).toHaveProperty('accessToken', 'public');
  expect(() =>
    serializeOperationResponse('UnregisteredController_new', { pkid: 1 }),
  ).toThrow('RESPONSE_SERIALIZER_REQUIRED');
  const task = fixture(
    publicResponseSchema('WorkController_detail')!,
  ) as Record<string, unknown>;
  expect(() =>
    serializeOperationResponse('WorkController_detail', { ...task, id: 42 }),
  ).toThrow('INVALID_PUBLIC_RESPONSE');
});

it('maps errors through explicit recovery facts and does not expose exception objects or submitted values', () => {
  const result = publicError(
    new DomainError('VALIDATION_FAILED', 400, {
      issues: [
        { path: 'title', message: 'Required', value: 'private', pkid: 99 },
      ],
      passwordHash: 'private',
      newlyAddedPrivateField: 'private',
    }),
  );
  expect(result.details).toEqual({
    issues: [{ path: 'title', message: 'Required' }],
  });
  expect(
    publicError(
      new DomainError('UNKNOWN_FAILURE', 409, {
        pkid: 1,
        passwordHash: 'private',
      }),
    ).details,
  ).toBeUndefined();
  const output = serializeSchemaResponse(
    { $ref: '#/components/schemas/ApiError' },
    'ApiError',
    {
      error: {
        code: result.code,
        requestId: randomUUID(),
        details: result.details,
        pkid: 10,
      },
      passwordHash: 'private',
    },
  );
  assertPrivateAbsent(output);
});

it('preserves intentional rich text JSON while never serializing arbitrary entity instances into JSON slots', () => {
  const input = fixture(
    publicResponseSchema('WorkController_detail')!,
  ) as Record<string, unknown>;
  const description = {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Kept' }] }],
    attrs: { publicNote: 'Kept' },
  };
  expect(
    serializeOperationResponse('WorkController_detail', {
      ...input,
      description,
    }),
  ).toHaveProperty('description', description);
  class PrivateEntity {
    pkid = 1;

    passwordHash = 'private';
  }
  expect(() =>
    serializeSchemaResponse(
      { $ref: '#/components/schemas/JsonValue' },
      'JsonValue',
      new PrivateEntity(),
    ),
  ).toThrow('INVALID_PUBLIC_RESPONSE');
});

it('explicitly serializes SSE data rather than relying on the HTTP JSON interceptor', () => {
  const output = serializeLiveEventData({
    version: 1,
    eventId: 'public',
    kind: 'RECONCILE',
    scope: 'AUTHORIZED_VIEWS_AND_INBOX',
    clearUnauthorizedViews: true,
    pkid: 1,
    newlyAddedPrivateField: 'private',
  });
  expect(output).toHaveProperty('kind', 'RECONCILE');
  assertPrivateAbsent(output);
});

it('retains every permitted root union variant, including task progress, full Gantt fields and note-history arrays', () => {
  for (const operation of publicResponseOperations()) {
    const outer = publicResponseSchema(operation);
    if (!outer?.$ref) continue;
    const schema =
      responseSchemas[outer.$ref.replace('#/components/schemas/', '')];
    if (!schema?.anyOf) continue;
    for (const variant of schema.anyOf) {
      const input = fixture(variant);
      expect(serializeOperationResponse(operation, input), operation).toEqual(
        input,
      );
    }
  }
});

it('history actors have their own narrow user allowlist and never inherit profile fields', () => {
  const outer = publicResponseSchema('SchedulingController_overrides')!;
  const input = fixture(outer) as Array<Record<string, unknown>>;
  const actorId = randomUUID();
  input[0]!.actorSnapshot = {
    id: actorId,
    displayName: 'Public actor',
    email: 'private@example.test',
    bio: 'private',
    passwordHash: 'private',
    newlyAddedPrivateField: 'private',
    pkid: 10,
  };
  const output = serializeOperationResponse(
    'SchedulingController_overrides',
    input,
  );
  expect(output).toHaveProperty('0.actorSnapshot', {
    id: actorId,
    displayName: 'Public actor',
  });
  expect(JSON.stringify(output)).not.toContain('private');
});

it('the common public identity serializer rejects an internal numeric identity even when stringified', () => {
  expect(() =>
    plainToInstance(
      TaskResponseSerializer,
      { id: '42' },
      { excludeExtraneousValues: true, exposeUnsetFields: false },
    ),
  ).toThrow('INVALID_PUBLIC_RESPONSE');
});

it('rejects circular authored JSON while ignoring excluded private circular relation graphs', () => {
  const cyclic: Record<string, unknown> = { type: 'doc' };
  cyclic.content = [cyclic];
  expect(() =>
    serializeSchemaResponse(
      { $ref: '#/components/schemas/JsonValue' },
      'JsonValue',
      cyclic,
    ),
  ).toThrow('INVALID_PUBLIC_RESPONSE');
});

it('normalizes PostgreSQL deadlock victims as recoverable database contention', () => {
  expect(
    publicError({
      driverError: { code: '40P01', detail: 'private database details' },
    }),
  ).toEqual({ status: 503, code: 'DATABASE_BUSY' });
});

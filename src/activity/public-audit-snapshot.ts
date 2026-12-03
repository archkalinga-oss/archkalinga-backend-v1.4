import { isUUID } from 'class-validator';
import { DomainError } from '../common/errors/domain-error.js';
import { copyPublicJson } from '../common/serializers/public-json.js';
import type { JsonValue } from '../database/interfaces/json-value.js';
import { publicAuditFields } from './public-audit-fields.js';

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function identifier(key: string, value: unknown): void {
  if (value === null) return;
  if (key === 'id' || key.endsWith('Id') || key.endsWith('_id')) {
    if (typeof value !== 'string' || !isUUID(value))
      throw new DomainError('PUBLIC_IDENTIFIER_REQUIRED', 500);
  }
  if (key.endsWith('Ids') || key.endsWith('_ids')) {
    if (
      !Array.isArray(value) ||
      !value.every((id) => typeof id === 'string' && isUUID(id))
    )
      throw new DomainError('PUBLIC_IDENTIFIER_REQUIRED', 500);
  }
}

function snapshotField(key: string, value: unknown): JsonValue {
  identifier(key, value);
  if (key === 'permissions') {
    if (
      !Array.isArray(value) ||
      !value.every((permission) => typeof permission === 'string')
    )
      throw new DomainError('INVALID_PUBLIC_SNAPSHOT', 500);
  }
  if (key === 'placement' && object(value))
    return value.beforeItemId === null
      ? { beforeItemId: null }
      : typeof value.beforeItemId === 'string' && isUUID(value.beforeItemId)
        ? { beforeItemId: value.beforeItemId }
        : {};
  if (key === 'exceptions' && Array.isArray(value))
    return value.map((exception) => {
      if (!object(exception))
        throw new DomainError('INVALID_PUBLIC_SNAPSHOT', 500);
      return Object.fromEntries(
        ['date', 'working', 'hours', 'reason']
          .filter((name) => exception[name] !== undefined)
          .map((name) => [name, copyPublicJson(exception[name])]),
      );
    });
  return copyPublicJson(value);
}

/** Project existing public facts only; pkid, relation objects and future entity fields cannot enter history accidentally. */
export function publicAuditSnapshot(
  resourceType: string,
  value: unknown,
): JsonValue {
  if (value === null || value === undefined) return null;
  if (Array.isArray(value))
    return value.map((item) => publicAuditSnapshot(resourceType, item));
  if (!object(value)) return copyPublicJson(value);
  const allowed = publicAuditFields[resourceType] ?? ['id'];
  const output: Record<string, JsonValue> = {};
  for (const key of allowed)
    if (value[key] !== undefined) output[key] = snapshotField(key, value[key]);
  return output;
}

const metadataFields = [
  'recipientUserId',
  'revisionId',
  'dependencyId',
  'reason',
  'runId',
  'inputRevision',
  'submissionId',
  'acceptedAttemptId',
  'noteRevisionId',
  'childTaskId',
  'manualScheduleReason',
  'checklistCount',
  'idempotencyKey',
  'requestHash',
  'enabled',
] as const;

/** Metadata is an explicit event vocabulary, rather than an arbitrary entity/exception payload. */
export function publicAuditMetadata(value: unknown): JsonValue {
  if (!object(value)) return {};
  const output: Record<string, JsonValue> = {};
  for (const key of metadataFields) {
    const item = value[key];
    if (item === undefined) continue;
    if (item !== null) {
      const valid =
        key === 'enabled'
          ? typeof item === 'boolean'
          : key === 'inputRevision' || key === 'checklistCount'
            ? typeof item === 'number' && Number.isFinite(item)
            : typeof item === 'string';
      if (!valid) throw new DomainError('INVALID_PUBLIC_SNAPSHOT', 500);
    }
    output[key] = snapshotField(key, item);
  }
  if (Array.isArray(value.fields))
    output.fields = value.fields.filter(
      (field) =>
        typeof field === 'string' &&
        [
          'displayName',
          'bio',
          'profession',
          'specialty',
          'discoveryEnabled',
        ].includes(field),
    );
  return output;
}

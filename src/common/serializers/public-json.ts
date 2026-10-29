import type { JsonValue } from '../../database/interfaces/json-value.js';
import { DomainError } from '../errors/domain-error.js';

/** Deliberately public product JSON (rich text/metadata/snapshots), never an arbitrary entity instance. */
export function copyPublicJson(
  value: unknown,
  seen = new Set<object>(),
): JsonValue {
  if (value === null || typeof value === 'string' || typeof value === 'boolean')
    return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value instanceof Date) return value.toISOString();
  if (typeof value !== 'object' || value === null || seen.has(value))
    throw new DomainError('INVALID_PUBLIC_RESPONSE', 500);
  const prototype: unknown = Object.getPrototypeOf(value);
  if (
    !Array.isArray(value) &&
    prototype !== Object.prototype &&
    prototype !== null
  )
    throw new DomainError('INVALID_PUBLIC_RESPONSE', 500);
  seen.add(value);
  const result: JsonValue = Array.isArray(value)
    ? value.map((item) => copyPublicJson(item, seen))
    : Object.fromEntries(
        Object.entries(value)
          .filter(([, item]) => item !== undefined)
          .map(([key, item]) => [key, copyPublicJson(item, seen)]),
      );
  seen.delete(value);
  return result;
}

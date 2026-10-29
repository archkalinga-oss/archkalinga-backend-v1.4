import { instanceToPlain, plainToInstance } from 'class-transformer';
import { isUUID } from 'class-validator';
import { DomainError } from '../../common/errors/domain-error.js';
import { AuditActorSerializer } from './audit-actor.serializer.js';

export function serializeAuditActor(value: unknown): object {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const input: Record<string, string> = {};
  if ('id' in value && value.id !== undefined) {
    if (typeof value.id !== 'string' || !isUUID(value.id))
      throw new DomainError('INVALID_PUBLIC_RESPONSE', 500);
    input.id = value.id;
  }
  if ('displayName' in value && value.displayName !== undefined) {
    if (typeof value.displayName !== 'string')
      throw new DomainError('INVALID_PUBLIC_RESPONSE', 500);
    input.displayName = value.displayName;
  }
  const output: unknown = instanceToPlain(
    plainToInstance(AuditActorSerializer, input, {
      excludeExtraneousValues: true,
      exposeUnsetFields: false,
    }),
    { excludeExtraneousValues: true, exposeUnsetFields: false },
  );
  if (!output || typeof output !== 'object')
    throw new DomainError('INVALID_PUBLIC_RESPONSE', 500);
  return output;
}

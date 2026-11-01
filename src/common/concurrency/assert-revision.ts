import { DomainError } from '../errors/domain-error.js';

export function assertRevision(actual: number, expected: number): void {
  if (actual !== expected) throw new DomainError('STALE_REVISION');
}

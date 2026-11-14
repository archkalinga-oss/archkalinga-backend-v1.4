import { DomainError } from '../../../common/errors/domain-error.js';

export function assertScheduleDuration(value: number): void {
  if (!Number.isInteger(value) || value <= 0)
    throw new DomainError('INVALID_DURATION', 400);
}

export function assertDependencyLag(value: number): void {
  if (!Number.isInteger(value))
    throw new DomainError('INVALID_DEPENDENCY', 400);
}

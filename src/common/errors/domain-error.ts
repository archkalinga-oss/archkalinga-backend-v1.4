export class DomainError extends Error {
  constructor(
    public readonly code: string,
    public readonly status = 409,
    public readonly details?: unknown,
  ) {
    super(code);
    this.name = 'DomainError';
  }
}

export function requireFound<T>(value: T | undefined | null): T {
  if (value === undefined || value === null)
    throw new DomainError('NOT_FOUND', 404);
  return value;
}

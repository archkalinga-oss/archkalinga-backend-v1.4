import { DomainError } from './domain-error.js';

export class RateLimitError extends DomainError {
  constructor(
    code: string,
    public readonly retryAfterSeconds: number,
  ) {
    super(code, 429);
  }
}

import { randomUUID } from 'node:crypto';
import { publicErrorDetails } from '../../serializers/public-error-details.js';
import { serializeSchemaResponse } from '../../serializers/serialize-response.js';
import {
  Catch,
  HttpException,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { DomainError } from '../../errors/domain-error.js';
import { RateLimitError } from '../../errors/rate-limit-error.js';

function errorCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined;
  if ('code' in error && typeof error.code === 'string') return error.code;
  return 'driverError' in error ? errorCode(error.driverError) : undefined;
}

export function publicError(error: unknown): {
  status: number;
  code: string;
  details?: unknown;
} {
  if (error instanceof DomainError)
    return {
      status: error.status,
      code: error.code,
      details: publicErrorDetails(error.code, error.details),
    };
  const code = errorCode(error);
  if (code === '23505') return { status: 409, code: 'CONFLICT' };
  if (code === '23503') return { status: 409, code: 'REFERENCE_IN_USE' };
  if (code === '23514') return { status: 409, code: 'INVARIANT_VIOLATION' };
  if (code === '55P03' || code === '57014' || code === '40P01')
    return { status: 503, code: 'DATABASE_BUSY' };
  if (error instanceof HttpException) {
    const status = error.getStatus();
    const codes: Record<number, string> = {
      400: 'VALIDATION_FAILED',
      401: 'UNAUTHENTICATED',
      403: 'FORBIDDEN',
      404: 'NOT_FOUND',
      413: 'REQUEST_TOO_LARGE',
      429: 'RATE_LIMITED',
    };
    return { status, code: codes[status] ?? 'REQUEST_FAILED' };
  }
  return { status: 500, code: 'REQUEST_FAILED' };
}

@Catch()
export class ErrorFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const request = host.switchToHttp().getRequest<Request>();
    const { status, code, details } = publicError(error);
    if (error instanceof RateLimitError)
      response.setHeader('Retry-After', String(error.retryAfterSeconds));
    response.status(status).json(
      serializeSchemaResponse(
        { $ref: '#/components/schemas/ApiError' },
        'ApiError',
        {
          error: {
            code,
            requestId:
              response.locals.requestId ??
              request.header('x-request-id') ??
              randomUUID(),
            ...(details !== undefined ? { details } : {}),
          },
        },
      ),
    );
  }
}

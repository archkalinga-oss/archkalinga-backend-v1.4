import { timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import { readEnvironment } from '../../configuration/environment.js';
import { DomainError } from '../../common/errors/domain-error.js';
import { newSecret } from '../services/token-crypto.js';
import type { SessionTokens } from '../interfaces/session-tokens.js';

const path = '/identity/sessions';

function cookie(request: Request, name: string): string | undefined {
  const value: unknown = request.cookies?.[name];
  return typeof value === 'string' ? value : undefined;
}

export function writeSessionCookies(reply: Response, tokens: SessionTokens) {
  const csrfToken = newSecret();
  const options = {
    httpOnly: true,
    secure: readEnvironment().nodeEnvironment === 'production',
    sameSite: 'strict' as const,
    path,
    maxAge: 30 * 86400000,
  };
  reply.cookie('refresh', tokens.refreshToken, options);
  reply.cookie('csrf', csrfToken, options);
  reply.header('cache-control', 'private, no-store');
  return {
    accessToken: tokens.accessToken,
    expiresIn: tokens.expiresIn,
    csrfToken,
  };
}

export function bootstrapFromRequest(request: Request) {
  if (!readEnvironment().webOrigins.includes(request.headers.origin ?? ''))
    throw new DomainError('CSRF_VALIDATION_FAILED', 403);
  const refreshToken = cookie(request, 'refresh');
  const csrfToken = cookie(request, 'csrf');
  if (!refreshToken || !csrfToken)
    throw new DomainError('AUTHENTICATION_REQUIRED', 401);
  return { refreshToken, csrfToken };
}

export function refreshFromRequest(request: Request): string {
  const tokens = bootstrapFromRequest(request);
  const header = request.headers['x-csrf-token'];
  if (
    typeof header !== 'string' ||
    Buffer.byteLength(header) !== Buffer.byteLength(tokens.csrfToken) ||
    !timingSafeEqual(Buffer.from(header), Buffer.from(tokens.csrfToken))
  )
    throw new DomainError('CSRF_VALIDATION_FAILED', 403);
  return tokens.refreshToken;
}

export function clearSessionCookies(reply: Response): void {
  reply.clearCookie('refresh', { path });
  reply.clearCookie('csrf', { path });
  reply.header('cache-control', 'private, no-store');
}

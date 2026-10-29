import type { EntityManager } from 'typeorm';
import { DomainError } from '../../common/errors/domain-error.js';
import { User } from '../entities/user.entity.js';
import { hashToken } from '../security/token-crypto.js';
import { loginFailure } from '../rules/session-rules.js';

/** Return failures so the caller commits attempt limits before throwing. */
export async function checkAccountCode(
  manager: EntityManager,
  email: string,
  code: string,
  kind: 'verify-email' | 'reset-password',
): Promise<User | DomainError> {
  const invalid = new DomainError('INVALID_SECURITY_TOKEN', 400);
  const user = await manager.findOne(User, {
    where: { email: email.toLowerCase().trim() },
    lock: { mode: 'pessimistic_write' },
  });
  if (!user || user.disabledAt) return invalid;
  if (user.lockedUntil && user.lockedUntil > new Date()) return invalid;
  const expiry =
    kind === 'verify-email' ? user.verificationExpiresAt : user.resetExpiresAt;
  const expected =
    kind === 'verify-email' ? user.verificationTokenHash : user.resetTokenHash;
  if (!expiry || expiry <= new Date() || !expected) return invalid;
  if (
    code.length === 6 &&
    /^[0-9]{6}$/.test(code) &&
    expected === hashToken(code)
  )
    return user;
  const failure = loginFailure(user.failedLoginCount);
  await manager.update(
    User,
    { id: user.id },
    {
      ...failure,
      ...(failure.lockedUntil
        ? {
            verificationTokenHash: null,
            verificationExpiresAt: null,
            resetTokenHash: null,
            resetExpiresAt: null,
          }
        : {}),
    },
  );
  return invalid;
}

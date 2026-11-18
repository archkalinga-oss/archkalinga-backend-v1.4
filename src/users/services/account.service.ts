import { Inject, Injectable } from '@nestjs/common';
import { checkAccountCode } from './check-account-code.js';
import { Database } from '../../database/database.js';
import { DomainError } from '../../common/errors/domain-error.js';
import { recordActivityAndQueueDelivery } from '../../activity/record-activity.js';
import { User } from '../entities/user.entity.js';
import { UserSession } from '../entities/user-session.entity.js';
import { hashToken, newVerificationCode } from './token-crypto.js';
import { queueSecurityEmail } from './queue-security-email.js';
import { lockActor } from './session.service.js';
import type { ActorContext } from '../interfaces/actor-context.js';
import { PASSWORD_HASHER } from '../constants/password-hasher.ts';
import { PasswordHasher } from '../interfaces/password-hasher.interface.ts';
import { INVALID_CREDENTIALS } from '../constants/error.ts';
import { PASSWORD_CHANGED } from '../constants/success.ts';

@Injectable()
export class AccountService {
  constructor(
    @Inject(Database) private readonly database: Database,
    @Inject(PASSWORD_HASHER) private readonly passwordHasher: PasswordHasher,
  ) {}

  async signup(input: {
    email: string;
    password: string;
    displayName: string;
  }) {
    const passwordHash = await this.passwordHasher.hash(input.password);
    const token = newVerificationCode();
    await this.database.transaction(async (manager) => {
      const result = await manager
        .createQueryBuilder()
        .insert()
        .into(User)
        .values({
          email: input.email,
          displayName: input.displayName,
          passwordHash,
          verificationTokenHash: hashToken(token),
          verificationExpiresAt: new Date(Date.now() + 600000),
        })
        .orIgnore()
        .returning('id')
        .execute();
      const returned: unknown = result.raw;
      const rows: unknown[] = Array.isArray(returned) ? returned : [];
      const row = rows[0];
      const id: unknown =
        typeof row === 'object' && row !== null && 'id' in row
          ? row.id
          : undefined;
      if (typeof id !== 'string') return;
      await queueSecurityEmail(manager, id, input.email, 'verify-email', token);
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: id,
        eventType: 'ACCOUNT_CREATED',
        resourceType: 'USER',
        resourceId: id,
        visibility: 'SECURITY',
      });
    });
    return { accepted: true as const };
  }

  async verifyEmail(token: string, email: string) {
    const result = await this.database.transaction(async (manager) => {
      const user = await checkAccountCode(
        manager,
        email,
        token,
        'verify-email',
      );
      if (user instanceof DomainError) return user;
      await manager.update(
        User,
        { id: user.id },
        {
          emailVerifiedAt: new Date(),
          failedLoginCount: 0,
          lockedUntil: null,
          verificationTokenHash: null,
          verificationExpiresAt: null,
        },
      );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: user.id,
        eventType: 'EMAIL_VERIFIED',
        resourceType: 'USER',
        resourceId: user.id,
        visibility: 'SECURITY',
      });
    });
    if (result instanceof DomainError) throw result;
    return { verified: true as const };
  }

  async requestSecurityEmail(
    email: string,
    kind: 'verify-email' | 'reset-password',
  ) {
    await this.database.transaction(async (manager) => {
      const user = await manager.findOne(User, {
        where: { email },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user && kind === 'reset-password')
        throw new DomainError('EMAIL_NOT_FOUND', 404);
      if (
        !user ||
        user.disabledAt ||
        (kind === 'verify-email' && user.emailVerifiedAt)
      )
        return;
      const expiry =
        kind === 'verify-email'
          ? user.verificationExpiresAt
          : user.resetExpiresAt;
      const lifetime = 600000;
      if (
        expiry &&
        expiry.getTime() <= Date.now() + lifetime &&
        expiry.getTime() - lifetime > Date.now() - 60000
      )
        return;
      const token = newVerificationCode();
      await manager.update(
        User,
        { id: user.id },
        kind === 'verify-email'
          ? {
              verificationTokenHash: hashToken(token),
              verificationExpiresAt: new Date(Date.now() + lifetime),
            }
          : {
              resetTokenHash: hashToken(token),
              resetExpiresAt: new Date(Date.now() + lifetime),
            },
      );
      await queueSecurityEmail(manager, user.id, user.email, kind, token);
    });
    return { accepted: true as const };
  }

  async resetPassword(
    token: string,
    password: string,
    email: string,
  ): Promise<void> {
    const passwordHash = await this.passwordHasher.hash(password);
    const result = await this.database.transaction(async (manager) => {
      const user = await checkAccountCode(
        manager,
        email,
        token,
        'reset-password',
      );
      if (user instanceof DomainError) return user;
      await manager.update(
        User,
        { id: user.id },
        {
          passwordHash,
          resetTokenHash: null,
          resetExpiresAt: null,
          failedLoginCount: 0,
          lockedUntil: null,
          tokenGeneration: user.tokenGeneration + 1,
        },
      );
      await manager.update(
        UserSession,
        { user: { pkid: user.pkid } },
        { revokedAt: new Date() },
      );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: user.id,
        eventType: 'PASSWORD_RESET',
        resourceType: 'USER',
        resourceId: user.id,
        visibility: 'SECURITY',
      });
    });
    if (result instanceof DomainError) throw result;
  }

  async changePassword(
    actor: ActorContext,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const passwordHash = await this.passwordHasher.hash(newPassword);

    await this.database.transaction(async (manager) => {
      const user = await lockActor(manager, actor);

      const valid = await this.passwordHasher.verify(
        user.passwordHash,
        currentPassword,
      );

      if (!valid) {
        throw new DomainError(INVALID_CREDENTIALS, 401);
      }

      await manager.update(
        User,
        { id: user.id },
        {
          passwordHash,
          resetTokenHash: null,
          resetExpiresAt: null,
          tokenGeneration: user.tokenGeneration + 1,
        },
      );

      await manager.update(
        UserSession,
        { user: { pkid: user.pkid } },
        { revokedAt: new Date() },
      );

      await recordActivityAndQueueDelivery(manager, {
        actorUserId: user.id,
        eventType: PASSWORD_CHANGED,
        resourceType: 'USER',
        resourceId: user.id,
        visibility: 'SECURITY',
      });
    });
  }
}

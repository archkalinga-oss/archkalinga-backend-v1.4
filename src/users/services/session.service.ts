import { userSessionRead } from '../queries/relation-reads.js';
import { ILike } from 'typeorm';
import { randomInt, randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { verify } from 'argon2';
import type { EntityManager } from 'typeorm';
import { Database } from '../../database/database.js';
import { readEnvironment } from '../../configuration/environment.js';
import { DomainError } from '../../common/errors/domain-error.js';
import { recordActivityAndQueueDelivery } from '../../activity/record-activity.js';
import { User } from '../entities/user.entity.js';
import { UserSession } from '../entities/user-session.entity.js';
import { hashToken, signToken, verifyToken } from '../security/token-crypto.js';
import { assertSessionActive, loginFailure } from '../rules/session-rules.js';
import { queueSecurityEmail } from '../operations/security-email.js';
import type { ActorContext } from '../interfaces/actor-context.js';
import type { SessionTokens } from '../interfaces/session-tokens.js';
import { PASSWORD_HASHER } from '../constants/password-hasher.ts';
import { PasswordHasher } from '../interfaces/password-hasher.interface.ts';

export async function issueTokens(
  userId: string,
  sessionId: string,
  generation: number,
): Promise<SessionTokens> {
  const config = readEnvironment();
  const claims = { sub: userId, sid: sessionId, generation };
  return {
    accessToken: await signToken({ ...claims, kind: 'access' }, config),
    refreshToken: await signToken({ ...claims, kind: 'refresh' }, config),
    expiresIn: 900,
  };
}

export async function lockActor(
  manager: EntityManager,
  actor: ActorContext,
): Promise<User> {
  const user = await manager.findOne(User, {
    where: { id: actor.userId },
    lock: { mode: 'pessimistic_write' },
  });
  const session = user
    ? await manager.findOne(UserSession, {
        ...userSessionRead,

        where: { id: actor.sessionId, user: { pkid: user.pkid } },
        lock: { mode: 'pessimistic_write', tables: ['user_sessions'] },
      })
    : null;
  if (!user || !session) throw new DomainError('SESSION_REVOKED', 401);
  assertSessionActive(
    {
      userDisabledAt: user.disabledAt,
      sessionRevokedAt: session.revokedAt,
      expiresAt: session.expiresAt,
      userGeneration: user.tokenGeneration,
      sessionGeneration: session.tokenGeneration,
    },
    user.tokenGeneration,
  );
  return user;
}

@Injectable()
export class SessionService {
  constructor(
    @Inject(Database) private readonly database: Database,
    @Inject(PASSWORD_HASHER) private readonly passwordHasher: PasswordHasher,
  ) {}

  async login(
    email: string,
    password: string,
    deviceName?: string,
    userAgent?: string,
  ) {
    const result = await this.database.transaction(async (manager) => {
      const user = await manager.findOne(User, {
        where: { email },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user || user.disabledAt)
        return new DomainError('INVALID_CREDENTIALS', 401);
      if (user.lockedUntil && user.lockedUntil > new Date())
        return new DomainError('LOGIN_LOCKED', 429);

      const valid = await this.passwordHasher.verify(
        user.passwordHash,
        password,
      );

      if (!valid) {
        await manager.update(
          User,
          { id: user.id },
          loginFailure(user.failedLoginCount),
        );
        return new DomainError('INVALID_CREDENTIALS', 401);
      }
      if (!user.emailVerifiedAt)
        return new DomainError('EMAIL_VERIFICATION_REQUIRED', 403);
      const id = randomUUID();
      if (user.twoFactorEnabled) {
        const otp = randomInt(100000, 1000000).toString();
        const challengeToken = await signToken(
          {
            sub: user.id,
            sid: id,
            generation: user.tokenGeneration,
            kind: 'otp',
          },
          readEnvironment(),
        );
        await manager.insert(UserSession, {
          id,
          user: { pkid: user.pkid },
          tokenGeneration: user.tokenGeneration,
          refreshTokenHash: `otp:${hashToken(`${id}:${otp}`)}`,
          expiresAt: new Date(Date.now() + 600000),
          deviceName,
          userAgent,
        });
        await queueSecurityEmail(
          manager,
          user.id,
          user.email,
          'login-otp',
          otp,
          id,
        );
        return { otpRequired: true as const, challengeToken };
      }
      await manager.update(
        User,
        { id: user.id },
        {
          failedLoginCount: 0,
          lockedUntil: null,
        },
      );
      const tokens = await issueTokens(user.id, id, user.tokenGeneration);
      await manager.insert(UserSession, {
        id,
        user: { pkid: user.pkid },
        tokenGeneration: user.tokenGeneration,
        refreshTokenHash: hashToken(tokens.refreshToken),
        expiresAt: new Date(Date.now() + 30 * 86400000),
        reauthenticatedAt: new Date(),
        deviceName,
        userAgent,
      });
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: user.id,
        eventType: 'SESSION_CREATED',
        resourceType: 'SESSION',
        resourceId: id,
        visibility: 'SECURITY',
      });
      return tokens;
    });
    if (result instanceof DomainError) throw result;
    return result;
  }

  async validateBootstrap(token: string): Promise<void> {
    const claims = await verifyToken(token, 'refresh', readEnvironment());
    await this.database.transaction(async (manager) => {
      await lockActor(manager, { userId: claims.sub, sessionId: claims.sid });
      const session = await manager.findOneOrFail(UserSession, {
        ...userSessionRead,
        where: { id: claims.sid },
      });
      if (
        session.tokenGeneration !== claims.generation ||
        hashToken(token) !== session.refreshTokenHash
      )
        throw new DomainError('SESSION_REVOKED', 401);
    });
  }

  async refresh(token: string): Promise<SessionTokens> {
    const claims = await verifyToken(token, 'refresh', readEnvironment());
    const result = await this.database.transaction(async (manager) => {
      const user = await lockActor(manager, {
        userId: claims.sub,
        sessionId: claims.sid,
      });
      const session = await manager.findOneOrFail(UserSession, {
        ...userSessionRead,
        where: { id: claims.sid },
      });
      if (claims.generation !== user.tokenGeneration)
        throw new DomainError('SESSION_REVOKED', 401);
      if (hashToken(token) !== session.refreshTokenHash) {
        await manager.update(
          UserSession,
          { id: session.id },
          {
            revokedAt: new Date(),
          },
        );
        await recordActivityAndQueueDelivery(manager, {
          actorUserId: user.id,
          eventType: 'REFRESH_REUSE_DETECTED',
          resourceType: 'SESSION',
          resourceId: session.id,
          visibility: 'SECURITY',
        });
        return new DomainError('REFRESH_REUSE_DETECTED', 401);
      }
      const tokens = await issueTokens(
        user.id,
        session.id,
        user.tokenGeneration,
      );
      await manager.update(
        UserSession,
        { id: session.id },
        {
          previousRefreshTokenHash: session.refreshTokenHash,
          refreshTokenHash: hashToken(tokens.refreshToken),
          rotatedAt: new Date(),
          expiresAt: new Date(Date.now() + 30 * 86400000),
        },
      );
      return tokens;
    });
    if (result instanceof DomainError) throw result;
    return result;
  }

  async logout(
    actor: ActorContext,
    all: boolean,
    sessionId = actor.sessionId,
  ): Promise<void> {
    await this.database.transaction(async (manager) => {
      const user = await lockActor(manager, actor);
      await manager.update(
        UserSession,
        all
          ? { user: { pkid: user.pkid } }
          : { id: sessionId, user: { pkid: user.pkid } },
        { revokedAt: new Date() },
      );
      if (all)
        await manager.update(
          User,
          { id: user.id },
          {
            tokenGeneration: user.tokenGeneration + 1,
          },
        );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: user.id,
        eventType: all ? 'ALL_SESSIONS_REVOKED' : 'SESSION_REVOKED',
        resourceType: 'USER',
        resourceId: user.id,
        visibility: 'SECURITY',
      });
    });
  }

  async reauthenticate(actor: ActorContext, password: string): Promise<void> {
    const result = await this.database.transaction(async (manager) => {
      const user = await lockActor(manager, actor);
      if (user.lockedUntil && user.lockedUntil > new Date())
        return new DomainError('LOGIN_LOCKED', 429);

      const valid = await this.passwordHasher.verify(
        user.passwordHash,
        password,
      );

      if (!valid) {
        await manager.update(
          User,
          { id: user.id },
          loginFailure(user.failedLoginCount),
        );
        return new DomainError('INVALID_CREDENTIALS', 401);
      }

      await manager.update(
        UserSession,
        { id: actor.sessionId },
        {
          reauthenticatedAt: new Date(),
        },
      );
      await manager.update(
        User,
        { id: user.id },
        {
          failedLoginCount: 0,
          lockedUntil: null,
        },
      );
      return null;
    });
    if (result) throw result;
  }

  async list(
    actor: ActorContext,
    offset: number,
    limit: number,
    search?: string,
  ) {
    const rows = await this.database.transaction((manager) =>
      manager.find(UserSession, {
        where: {
          user: { id: actor.userId },
          ...(search
            ? { deviceName: ILike(`%${search.replace(/[\\%_]/g, '\\$&')}%`) }
            : {}),
        },
        select: {
          pkid: true,
          id: true,
          deviceName: true,
          createdAt: true,
          expiresAt: true,
          revokedAt: true,
        },
        order: { createdAt: 'DESC', id: 'ASC' },
        skip: offset,
        take: limit,
      }),
    );
    return rows.map((row) => ({
      id: row.id,
      deviceName: row.deviceName,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      revokedAt: row.revokedAt,
      current: row.id === actor.sessionId,
    }));
  }
}

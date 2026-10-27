import { userSessionRead } from "../queries/relation-reads.js";
import { Inject, Injectable } from "@nestjs/common";
import { Database } from "../../database/database.js";
import { readEnvironment } from "../../configuration/environment.js";
import { DomainError, requireFound } from "../../common/errors/domain-error.js";
import { recordActivityAndQueueDelivery } from "../../activity/record-activity.js";
import { User } from "../entities/user.entity.js";
import { UserSession } from "../entities/user-session.entity.js";
import { hashToken, verifyToken } from "../security/token-crypto.js";
import { issueTokens, lockActor } from "./session.service.js";
import {
  assertRecentReauthentication,
  assertSessionActive,
  loginFailure,
} from "../rules/session-rules.js";
import type { ActorContext } from "../interfaces/actor-context.js";

@Injectable()
export class OtpService {
  constructor(@Inject(Database) private readonly database: Database) {}

  async validate(challenge: string, code: string) {
    const claims = await verifyToken(challenge, "otp", readEnvironment());
    const result = await this.database.transaction(async (manager) => {
      const user = requireFound(
        await manager.findOne(User, {
          where: { id: claims.sub },
          lock: { mode: "pessimistic_write" },
        }),
      );
      const session = await manager.findOne(UserSession, {
        ...userSessionRead,

        where: { id: claims.sid, user: { pkid: user.pkid } },
        lock: { mode: "pessimistic_write", tables: ["user_sessions"] },
      });
      if (!session || !session.refreshTokenHash.startsWith("otp:"))
        throw new DomainError("INVALID_OTP", 401);
      assertSessionActive(
        {
          userDisabledAt: user.disabledAt,
          sessionRevokedAt: session.revokedAt,
          expiresAt: session.expiresAt,
          userGeneration: user.tokenGeneration,
          sessionGeneration: session.tokenGeneration,
        },
        claims.generation,
      );
      if (user.lockedUntil && user.lockedUntil > new Date())
        throw new DomainError("LOGIN_LOCKED", 429);
      if (
        session.refreshTokenHash !== `otp:${hashToken(`${session.id}:${code}`)}`
      ) {
        await manager.update(
          User,
          { id: user.id },
          loginFailure(user.failedLoginCount),
        );
        return new DomainError("INVALID_OTP", 401);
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
          refreshTokenHash: hashToken(tokens.refreshToken),
          expiresAt: new Date(Date.now() + 30 * 86400000),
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
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: user.id,
        eventType: "SESSION_CREATED",
        resourceType: "SESSION",
        resourceId: session.id,
        visibility: "SECURITY",
      });
      return tokens;
    });
    if (result instanceof DomainError) throw result;
    return result;
  }

  configure(actor: ActorContext, enabled: boolean) {
    return this.database.transaction(async (manager) => {
      await lockActor(manager, actor);
      const session = await manager.findOneOrFail(UserSession, {
        ...userSessionRead,
        where: { id: actor.sessionId },
      });
      assertRecentReauthentication(session.reauthenticatedAt);
      await manager.update(
        User,
        { id: actor.userId },
        { twoFactorEnabled: enabled },
      );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: actor.userId,
        eventType: "TWO_FACTOR_CHANGED",
        resourceType: "USER",
        resourceId: actor.userId,
        visibility: "SECURITY",
        metadata: { enabled },
      });
    });
  }
}

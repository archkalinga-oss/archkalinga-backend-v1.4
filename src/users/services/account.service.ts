import { Inject, Injectable } from "@nestjs/common";
import { argon2id, hash, verify } from "argon2";
import { MoreThan } from "typeorm";
import { Database } from "../../database/database.js";
import { DomainError } from "../../common/errors/domain-error.js";
import { recordActivityAndQueueDelivery } from "../../activity/record-activity.js";
import { User } from "../entities/user.entity.js";
import { UserSession } from "../entities/user-session.entity.js";
import { hashToken, newSecret } from "../security/token-crypto.js";
import { queueSecurityEmail } from "../operations/security-email.js";
import { lockActor } from "./session.service.js";
import type { ActorContext } from "../interfaces/actor-context.js";

export function hashPassword(password: string): Promise<string> {
  return hash(password, {
    type: argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
}

@Injectable()
export class AccountService {
  constructor(@Inject(Database) private readonly database: Database) {}

  async signup(input: {
    email: string;
    password: string;
    displayName: string;
  }) {
    const passwordHash = await hashPassword(input.password);
    const token = newSecret();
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
          verificationExpiresAt: new Date(Date.now() + 86400000),
        })
        .orIgnore()
        .returning("id")
        .execute();
      const returned: unknown = result.raw;
      const rows: unknown[] = Array.isArray(returned) ? returned : [];
      const row = rows[0];
      const id: unknown =
        typeof row === "object" && row !== null && "id" in row
          ? row.id
          : undefined;
      if (typeof id !== "string") return;
      await queueSecurityEmail(manager, id, input.email, "verify-email", token);
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: id,
        eventType: "ACCOUNT_CREATED",
        resourceType: "USER",
        resourceId: id,
        visibility: "SECURITY",
      });
    });
    return { accepted: true as const };
  }

  async verifyEmail(token: string) {
    await this.database.transaction(async (manager) => {
      const user = await manager.findOne(User, {
        where: {
          verificationTokenHash: hashToken(token),
          verificationExpiresAt: MoreThan(new Date()),
        },
        lock: { mode: "pessimistic_write" },
      });
      if (!user || user.disabledAt)
        throw new DomainError("INVALID_SECURITY_TOKEN", 400);
      await manager.update(
        User,
        { id: user.id },
        {
          emailVerifiedAt: new Date(),
          verificationTokenHash: null,
          verificationExpiresAt: null,
        },
      );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: user.id,
        eventType: "EMAIL_VERIFIED",
        resourceType: "USER",
        resourceId: user.id,
        visibility: "SECURITY",
      });
    });
    return { verified: true as const };
  }

  async requestSecurityEmail(
    email: string,
    kind: "verify-email" | "reset-password",
  ) {
    await this.database.transaction(async (manager) => {
      const user = await manager.findOne(User, {
        where: { email },
        lock: { mode: "pessimistic_write" },
      });
      if (
        !user ||
        user.disabledAt ||
        (kind === "verify-email" && user.emailVerifiedAt)
      )
        return;
      const expiry =
        kind === "verify-email"
          ? user.verificationExpiresAt
          : user.resetExpiresAt;
      const lifetime = kind === "verify-email" ? 86400000 : 3600000;
      if (expiry && expiry.getTime() - lifetime > Date.now() - 60000) return;
      const token = newSecret();
      await manager.update(
        User,
        { id: user.id },
        kind === "verify-email"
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

  async resetPassword(token: string, password: string): Promise<void> {
    const passwordHash = await hashPassword(password);
    await this.database.transaction(async (manager) => {
      const user = await manager.findOne(User, {
        where: {
          resetTokenHash: hashToken(token),
          resetExpiresAt: MoreThan(new Date()),
        },
        lock: { mode: "pessimistic_write" },
      });
      if (!user || user.disabledAt)
        throw new DomainError("INVALID_SECURITY_TOKEN", 400);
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
        eventType: "PASSWORD_RESET",
        resourceType: "USER",
        resourceId: user.id,
        visibility: "SECURITY",
      });
    });
  }

  async changePassword(
    actor: ActorContext,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const passwordHash = await hashPassword(newPassword);
    await this.database.transaction(async (manager) => {
      const user = await lockActor(manager, actor);
      if (!(await verify(user.passwordHash, currentPassword)))
        throw new DomainError("INVALID_CREDENTIALS", 401);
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
        eventType: "PASSWORD_CHANGED",
        resourceType: "USER",
        resourceId: user.id,
        visibility: "SECURITY",
      });
    });
  }
}

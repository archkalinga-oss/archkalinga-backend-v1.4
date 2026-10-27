import { userSessionRead } from "../queries/relation-reads.js";
import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
} from "@nestjs/common";
import { Database } from "../../database/database.js";
import { readEnvironment } from "../../configuration/environment.js";
import { DomainError } from "../../common/errors/domain-error.js";
import { User } from "../entities/user.entity.js";
import { UserSession } from "../entities/user-session.entity.js";
import { verifyToken } from "../security/token-crypto.js";
import { assertSessionActive } from "../rules/session-rules.js";
import type { AuthenticatedRequest } from "../interfaces/authenticated-request.js";
import {
  AUTHENTICATION_REQUIRED,
  SESSION_REVOKED,
} from "../constants/error.ts";

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(@Inject(Database) private readonly database: Database) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    if (!authorization?.startsWith("Bearer "))
      throw new DomainError(AUTHENTICATION_REQUIRED, 401);
    const claims = await verifyToken(
      authorization.slice(7),
      "access",
      readEnvironment(),
    );
    await this.database.transaction(async (manager) => {
      const user = await manager.findOne(User, {
        where: { id: claims.sub },
        select: {
          id: true,
          pkid: true,
          disabledAt: true,
          tokenGeneration: true,
        },
      });
      const session = user
        ? await manager.findOne(UserSession, {
            ...userSessionRead,
            where: { id: claims.sid, user: { pkid: user.pkid } },
          })
        : null;
      if (!user || !session) throw new DomainError(SESSION_REVOKED, 401);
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
    });
    request.userId = claims.sub;
    request.actor = { userId: claims.sub, sessionId: claims.sid };
    return true;
  }
}

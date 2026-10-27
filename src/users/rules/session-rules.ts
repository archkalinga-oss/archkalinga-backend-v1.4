import { DomainError } from "../../common/errors/domain-error.js";

import type { SessionFacts } from "../interfaces/session-facts.js";

export type { SessionFacts } from "../interfaces/session-facts.js";

export function assertSessionActive(
  facts: SessionFacts,
  generation: number,
  now = new Date(),
): void {
  if (
    facts.userDisabledAt ||
    facts.sessionRevokedAt ||
    facts.expiresAt <= now ||
    facts.userGeneration !== generation ||
    facts.sessionGeneration !== generation
  ) {
    throw new DomainError("SESSION_REVOKED", 401);
  }
}

export function assertRecentReauthentication(
  reauthenticatedAt: Date | null,
  now = new Date(),
): void {
  if (
    !reauthenticatedAt ||
    now.getTime() - reauthenticatedAt.getTime() > 5 * 60_000
  ) {
    throw new DomainError("REAUTHENTICATION_REQUIRED", 403);
  }
}

export function loginFailure(
  count: number,
  now = new Date(),
): { failedLoginCount: number; lockedUntil: Date | null } {
  const next = count + 1;
  return {
    failedLoginCount: next,
    lockedUntil: next >= 5 ? new Date(now.getTime() + 15 * 60_000) : null,
  };
}

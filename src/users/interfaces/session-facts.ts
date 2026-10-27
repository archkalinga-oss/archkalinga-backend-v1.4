export interface SessionFacts {
  userDisabledAt: Date | null;
  sessionRevokedAt: Date | null;
  expiresAt: Date;
  userGeneration: number;
  sessionGeneration: number;
}

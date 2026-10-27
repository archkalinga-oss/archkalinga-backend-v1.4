/** UUID/pkid references only; related user credentials and profiles are not loaded. */
export const userSessionRead = {
  relations: { user: true },
  select: {
    pkid: true,
    id: true,
    refreshTokenHash: true,
    previousRefreshTokenHash: true,
    tokenGeneration: true,
    expiresAt: true,
    revokedAt: true,
    rotatedAt: true,
    reauthenticatedAt: true,
    deviceName: true,
    userAgent: true,
    createdAt: true,
    user: { id: true, pkid: true },
  },
} as const;

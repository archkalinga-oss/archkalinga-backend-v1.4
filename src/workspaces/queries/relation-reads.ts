/** UUID/pkid references only; related user credentials and profiles are not loaded. */
export const workspaceRead = {
  relations: { createdBy: true },
  select: {
    pkid: true,
    id: true,
    name: true,
    discoveryEnabled: true,
    archivedAt: true,
    revision: true,
    updatedAt: true,
    createdAt: true,
    createdBy: { id: true, pkid: true },
  },
} as const;

/** UUID/pkid references only; related user credentials and profiles are not loaded. */
export const workspaceRoleRead = {
  relations: { workspace: true },
  select: {
    pkid: true,
    id: true,
    name: true,
    permissions: true,
    protected: true,
    revision: true,
    updatedAt: true,
    createdAt: true,
    workspace: { id: true, pkid: true },
  },
} as const;

/** UUID/pkid references only; related user credentials and profiles are not loaded. */
export const workspaceMemberRead = {
  relations: { workspace: true, user: true, role: true },
  select: {
    pkid: true,
    id: true,
    active: true,
    revision: true,
    updatedAt: true,
    createdAt: true,
    workspace: { id: true, pkid: true },
    user: { id: true, pkid: true },
    role: { id: true, pkid: true },
  },
} as const;

/** UUID/pkid references only; related user credentials and profiles are not loaded. */
export const workspaceInviteRead = {
  relations: { workspace: true, invitedBy: true, intended: true, role: true },
  select: {
    pkid: true,
    id: true,
    email: true,
    tokenHash: true,
    expiresAt: true,
    status: true,
    decidedAt: true,
    revision: true,
    updatedAt: true,
    createdAt: true,
    workspace: { id: true, pkid: true },
    invitedBy: { id: true, pkid: true },
    intended: { id: true, pkid: true },
    role: { id: true, pkid: true },
  },
} as const;

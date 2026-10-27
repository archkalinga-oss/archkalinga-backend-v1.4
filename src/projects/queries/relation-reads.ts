/** UUID/pkid references only; related user credentials and profiles are not loaded. */
export const projectRead = {
  relations: { workspace: true, createdBy: true, currentScheduleRun: true },
  select: {
    pkid: true,
    id: true,
    name: true,
    description: true,
    archivedAt: true,
    plannedStartDate: true,
    requiredFinishDate: true,
    scheduleInputRevision: true,
    revision: true,
    updatedAt: true,
    createdAt: true,
    workspace: { id: true, pkid: true },
    createdBy: { id: true, pkid: true },
    currentScheduleRun: { id: true, pkid: true },
  },
} as const;

/** UUID/pkid references only; related user credentials and profiles are not loaded. */
export const projectRoleRead = {
  relations: { project: true },
  select: {
    pkid: true,
    id: true,
    name: true,
    permissions: true,
    protected: true,
    revision: true,
    updatedAt: true,
    createdAt: true,
    project: { id: true, pkid: true },
  },
} as const;

/** UUID/pkid references only; related user credentials and profiles are not loaded. */
export const projectMembershipRead = {
  relations: { project: true, user: true, role: true },
  select: {
    pkid: true,
    id: true,
    active: true,
    revision: true,
    updatedAt: true,
    createdAt: true,
    project: { id: true, pkid: true },
    user: { id: true, pkid: true },
    role: { id: true, pkid: true },
  },
} as const;

/** UUID/pkid references only; related user credentials and profiles are not loaded. */
export const projectInviteRead = {
  relations: { project: true, invitedBy: true, intended: true, role: true },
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
    project: { id: true, pkid: true },
    invitedBy: { id: true, pkid: true },
    intended: { id: true, pkid: true },
    role: { id: true, pkid: true },
  },
} as const;

/** UUID/pkid references only; related user credentials and profiles are not loaded. */
export const projectStatusRead = {
  relations: { project: true },
  select: {
    pkid: true,
    id: true,
    name: true,
    stage: true,
    canonical: true,
    active: true,
    color: true,
    rank: true,
    revision: true,
    updatedAt: true,
    createdAt: true,
    project: { id: true, pkid: true },
  },
} as const;

/** UUID/pkid references only; related user credentials and profiles are not loaded. */
export const projectTaskTypeRead = {
  relations: { project: true },
  select: {
    pkid: true,
    id: true,
    name: true,
    color: true,
    description: true,
    rank: true,
    active: true,
    revision: true,
    updatedAt: true,
    createdAt: true,
    project: { id: true, pkid: true },
  },
} as const;

/** UUID/pkid references only; related user credentials and profiles are not loaded. */
export const projectPriorityRead = {
  relations: { project: true },
  select: {
    pkid: true,
    id: true,
    name: true,
    color: true,
    description: true,
    rank: true,
    active: true,
    revision: true,
    updatedAt: true,
    createdAt: true,
    project: { id: true, pkid: true },
  },
} as const;

/** UUID/pkid references only; related user credentials and profiles are not loaded. */
export const projectSeverityRead = {
  relations: { project: true },
  select: {
    pkid: true,
    id: true,
    name: true,
    color: true,
    description: true,
    rank: true,
    active: true,
    revision: true,
    updatedAt: true,
    createdAt: true,
    project: { id: true, pkid: true },
  },
} as const;

/** UUID/pkid references only; related user credentials and profiles are not loaded. */
export const projectLabelRead = {
  relations: { project: true },
  select: {
    pkid: true,
    id: true,
    name: true,
    color: true,
    description: true,
    rank: true,
    active: true,
    revision: true,
    updatedAt: true,
    createdAt: true,
    project: { id: true, pkid: true },
  },
} as const;

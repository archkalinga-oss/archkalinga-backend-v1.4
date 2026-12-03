/** UUID/pkid references only; related user credentials and profiles are not loaded. */
export const changeRequestRead = {
  relations: {
    project: true,
    createdBy: true,
    escalatedTo: true,
    resolvedBy: true,
    task: true,
    checklistEntry: true,
  },
  select: {
    pkid: true,
    id: true,
    workRequired: true,
    route: true,
    currentLevel: true,
    closureReason: true,
    title: true,
    reason: true,
    impactType: true,
    priority: true,
    costImpact: true,
    timeImpactDays: true,
    proposedChanges: true,
    status: true,
    reviewRound: true,
    resolution: true,
    resolvedAt: true,
    revision: true,
    updatedAt: true,
    createdAt: true,
    project: { id: true, pkid: true },
    createdBy: { id: true, pkid: true },
    escalatedTo: { id: true, pkid: true },
    resolvedBy: { id: true, pkid: true },
    task: { id: true, pkid: true },
    checklistEntry: { id: true, pkid: true },
  },
} as const;

/** UUID/pkid references only; related user credentials and profiles are not loaded. */
export const changeRequestDocumentRead = {
  relations: { project: true, changeRequest: true, document: true },
  select: {
    pkid: true,
    id: true,
    createdAt: true,
    project: { id: true, pkid: true },
    changeRequest: { id: true, pkid: true },
    document: { id: true, pkid: true },
  },
} as const;

/** UUID/pkid references only; related user credentials and profiles are not loaded. */
export const changeRequestThreadMessageRead = {
  relations: { project: true, author: true, changeRequest: true },
  select: {
    pkid: true,
    id: true,
    body: true,
    deletedAt: true,
    revision: true,
    updatedAt: true,
    createdAt: true,
    project: { id: true, pkid: true },
    author: { id: true, pkid: true },
    changeRequest: { id: true, pkid: true },
  },
} as const;

/** UUID/pkid references only; related user credentials and profiles are not loaded. */
export const changeRequestMessageAttachmentRead = {
  relations: { project: true, uploadedBy: true, message: true },
  select: {
    pkid: true,
    id: true,
    storageKey: true,
    fileName: true,
    contentType: true,
    byteSize: true,
    sha256: true,
    tombstonedAt: true,
    createdAt: true,
    project: { id: true, pkid: true },
    uploadedBy: { id: true, pkid: true },
    message: { id: true, pkid: true },
  },
} as const;

/** UUID/pkid references only; related user credentials and profiles are not loaded. */
export const changeRequestReviewRead = {
  relations: { project: true, reviewer: true, changeRequest: true },
  select: {
    pkid: true,
    id: true,
    reviewRound: true,
    decision: true,
    reason: true,
    decidedAt: true,
    createdAt: true,
    project: { id: true, pkid: true },
    reviewer: { id: true, pkid: true },
    changeRequest: { id: true, pkid: true },
  },
} as const;

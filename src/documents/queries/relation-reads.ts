/** UUID/pkid references only; related user credentials and profiles are not loaded. */
export const taskDocumentRevisionRead = {
  relations: { project: true, author: true, document: true },
  select: {
    pkid: true,
    id: true,
    revisionNumber: true,
    name: true,
    description: true,
    metadata: true,
    createdAt: true,
    project: { id: true, pkid: true },
    author: { id: true, pkid: true },
    document: { id: true, pkid: true },
  },
} as const;

/** UUID/pkid references only; related user credentials and profiles are not loaded. */
export const taskDocumentRead = {
  relations: {
    project: true,
    createdBy: true,
    task: true,
    checklistEntry: true,
    sourceDocument: true,
    currentRevision: true,
  },
  select: {
    pkid: true,
    id: true,
    kind: true,
    deletedAt: true,
    revision: true,
    updatedAt: true,
    createdAt: true,
    project: { id: true, pkid: true },
    createdBy: { id: true, pkid: true },
    task: { id: true, pkid: true },
    checklistEntry: { id: true, pkid: true },
    sourceDocument: { id: true, pkid: true },
    currentRevision: { id: true, pkid: true },
  },
} as const;

/** UUID/pkid references only; related user credentials and profiles are not loaded. */
export const taskDocumentAttachmentRead = {
  relations: {
    project: true,
    uploadedBy: true,
    document: true,
    sourceAttachment: true,
  },
  select: {
    pkid: true,
    id: true,
    versionNumber: true,
    storageKey: true,
    fileName: true,
    contentType: true,
    byteSize: true,
    sha256: true,
    tombstonedAt: true,
    createdAt: true,
    project: { id: true, pkid: true },
    uploadedBy: { id: true, pkid: true },
    document: { id: true, pkid: true },
    sourceAttachment: { id: true, pkid: true },
  },
} as const;

import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { TaskDocument } from '../src/documents/entities/task-document.entity.js';
import { ChangeRequest } from '../src/change-requests/entities/change-request.entity.js';
import { documentResponse } from '../src/documents/queries/document-access.js';
import { requestResponse } from '../src/change-requests/queries/access.js';

it('document mapping retains UUID identity and fails closed for numeric keys and newly added private relations', () => {
  const id = randomUUID(),
    projectId = randomUUID(),
    taskId = randomUUID(),
    revisionId = randomUUID();
  const document = Object.assign(new TaskDocument(), {
    id,
    project: { id: projectId, pkid: 2 },
    task: { id: taskId, pkid: 3 },
    currentRevision: { id: revisionId, pkid: 5 },
    checklistEntry: null,
    sourceDocument: null,
    kind: 'REFERENCE',
    deletedAt: null,
    revision: 7,
    createdAt: new Date(),
    updatedAt: new Date(),
    pkid: 1,
    futurePrivateField: 'do-not-publish',
    createdBy: {
      id: randomUUID(),
      pkid: 4,
      passwordHash: 'private-password',
      resetTokenHash: 'private-reset',
    },
  });
  const response = documentResponse(document);
  expect(response).toMatchObject({
    id,
    projectId,
    taskId,
    currentRevisionId: revisionId,
    checklistItemId: null,
    revision: 7,
  });
  expect(Object.keys(response).some((key) => /pkid/i.test(key))).toBe(false);
  expect(JSON.stringify(response)).not.toContain('private');
  expect(JSON.stringify(response)).not.toContain('do-not-publish');
});

it('change-request mapping preserves public UUID references and decimal values without exposing internal entities', () => {
  const id = randomUUID(),
    projectId = randomUUID(),
    taskId = randomUUID(),
    author = randomUUID();
  const request = Object.assign(new ChangeRequest(), {
    id,
    project: { id: projectId, pkid: 12 },
    task: { id: taskId, pkid: 13 },
    checklistEntry: null,
    title: 'Change',
    reason: 'Reason',
    impactType: 'COST',
    priority: 'NORMAL',
    costImpact: '1.2500',
    timeImpactDays: null,
    proposedChanges: 'Proposal',
    status: 'OPEN',
    route: [{ taskId, userId: author }],
    currentLevel: 0,
    closureReason: null,
    reviewRound: 1,
    escalatedTo: null,
    resolution: null,
    resolvedBy: null,
    resolvedAt: null,
    revision: 2,
    createdAt: new Date(),
    updatedAt: new Date(),
    pkid: 11,
    futurePrivateField: 'do-not-publish',
    createdBy: {
      id: author,
      pkid: 14,
      verificationTokenHash: 'private-verification',
    },
  });
  const response = requestResponse(request);
  expect(response).toMatchObject({
    id,
    projectId,
    taskId,
    createdByUserId: author,
    costImpact: '1.2500',
    revision: 2,
  });
  expect(Object.keys(response).some((key) => /pkid/i.test(key))).toBe(false);
  expect(JSON.stringify(response)).not.toContain('private');
  expect(JSON.stringify(response)).not.toContain('do-not-publish');
});

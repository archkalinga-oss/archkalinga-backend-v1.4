import type { EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { ProjectStatus } from '../../../projects/entities/project-status.entity.js';
import { Project } from '../../../projects/entities/project.entity.js';
import { User } from '../../../users/entities/user.entity.js';
import type { ChecklistActionDto } from '../../dtos/checklists/checklist-action.dto.js';
import { ChecklistSubmission } from '../../entities/checklist-submission.entity.js';
import { Checklist } from '../../entities/checklist.entity.js';
import type { ChecklistStage } from '../../enums/checklist-stage.js';
import type { IChecklistAttemptRow } from '../../interfaces/checklist-attempt-row.interface.js';
import { captureSubmissionEvidence } from '../../queries/checklists/capture-submission-evidence.js';
import { readChecklistEntry } from '../../queries/checklists/read-checklist-entry.js';

export async function loadChecklistActionHistory(
  manager: EntityManager,
  projectId: string,
  entryId: string,
) {
  const attempts = (
    await manager.find(ChecklistSubmission, {
      where: { checklistEntry: { id: entryId } },
      select: { pkid: true, id: true, outcome: true, attemptNumber: true },
      order: { attemptNumber: 'DESC' },
    })
  ).map((row) => ({
    id: row.id,
    outcome: row.outcome,
    attempt_number: row.attemptNumber,
  }));
  const statuses = await manager.find(ProjectStatus, {
    where: { project: { id: projectId }, active: true },
    select: { pkid: true, id: true, stage: true, canonical: true },
  });
  return {
    attempts,
    statuses: statuses.map((row) => ({
      id: row.id,
      stage: row.stage as ChecklistStage,
      canonical: row.canonical,
    })),
  };
}

export async function applySubmissionTransition(
  manager: EntityManager,
  projectId: string,
  entryId: string,
  userId: string,
  checklistActionDto: ChecklistActionDto,
  attempts: IChecklistAttemptRow[],
  action: string,
) {
  const pending = attempts.find((attempt) => attempt.outcome === 'PENDING');
  if (action === 'NONE') return pending?.id;
  const actor = requireFound(
    await manager.findOne(User, {
      where: { id: userId },
      select: { pkid: true, id: true },
    }),
  );
  if (action === 'CREATE') {
    const project = requireFound(
      await manager.findOne(Project, {
        where: { id: projectId },
        select: { pkid: true, id: true },
      }),
    );
    const checklistEntry = requireFound(
      await manager.findOne(Checklist, {
        where: { id: entryId },
        select: { pkid: true, id: true },
      }),
    );
    const attempt = await manager.save(
      ChecklistSubmission,
      manager.create(ChecklistSubmission, {
        project,
        checklistEntry,
        submittedBy: actor,
        attemptNumber: (attempts[0]?.attempt_number ?? 0) + 1,
        note: checklistActionDto.note ?? null,
      }),
    );
    await captureSubmissionEvidence(manager, projectId, entryId, attempt.id);
    return attempt.id;
  }
  const outcome =
    action === 'ACCEPT'
      ? 'ACCEPTED'
      : action === 'REJECT'
        ? 'REJECTED'
        : 'WITHDRAWN';
  await manager
    .createQueryBuilder()
    .update(ChecklistSubmission)
    .set({
      outcome,
      decidedBy: actor,
      decidedAt: () => 'CURRENT_TIMESTAMP',
      decisionReason: checklistActionDto.note ?? null,
    })
    .where({ id: requireFound(pending).id, outcome: 'PENDING' })
    .execute();
  return pending?.id;
}

export async function saveChecklistTransition(
  manager: EntityManager,
  projectId: string,
  entryId: string,
  rank: number,
  statusId: string,
  stage: ChecklistStage,
) {
  const status = statusId
    ? requireFound(
        await manager.findOne(ProjectStatus, {
          where: { id: statusId },
          select: { id: true, pkid: true },
        }),
      )
    : null;
  await manager
    .createQueryBuilder()
    .update(Checklist)
    .set({
      rank,
      status,
      effectiveStage: stage,
      revision: () => 'revision + 1',
      updatedAt: () => 'CURRENT_TIMESTAMP',
    })
    .where({ id: entryId })
    .execute();
  return readChecklistEntry(manager, projectId, entryId);
}

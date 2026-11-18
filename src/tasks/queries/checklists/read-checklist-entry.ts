import { IsNull, type EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { Checklist } from '../../entities/checklist.entity.js';
import type { IChecklistSnapshot } from '../../interfaces/checklist-snapshot.interface.js';
import { loadProjectProgress } from '../tasks/calculate-project-progress.js';
import { checklistStage } from '../../rules/checklists/checklist-stage.js';
import { checklistEntryResponseRelations } from './public-checklist-entry-fields.js';

/** Explicit UUID boundary row, preserving the checklist action receipt/current contract. */
export async function readChecklistEntry(
  manager: EntityManager,
  projectId: string,
  entryId: string,
): Promise<IChecklistSnapshot> {
  const row = requireFound(
    await manager.findOne(Checklist, {
      ...checklistEntryResponseRelations,
      where: { id: entryId, project: { id: projectId }, deletedAt: IsNull() },
    }),
  );
  const branchProgress = row.linkedChildTask
    ? requireFound(
        (await loadProjectProgress(manager, projectId)).tasks.get(
          row.linkedChildTask.id,
        ),
      )
    : undefined;
  return {
    id: row.id,
    projectId: requireFound(row.project).id,
    taskId: requireFound(row.task).id,
    title: row.title,
    description: row.description,
    rank: row.rank,
    statusId: row.status?.id,
    effectiveStage: branchProgress?.stage ?? checklistStage(row.effectiveStage),
    linkedChildTaskId: row.linkedChildTask?.id ?? null,
    deletedAt: row.deletedAt,
    durationDays: row.durationDays,
    earliestStartDate: row.earliestStartDate,
    manualStartDate: row.manualStartDate,
    manualFinishDate: row.manualFinishDate,
    revision: row.revision,
    updatedAt: row.updatedAt,
    createdAt: row.createdAt,
  };
}

/** Caller already owns identity/project locks; lock only the checklist row before loading relations. */
export async function lockChecklistEntry(
  manager: EntityManager,
  projectId: string,
  entryId: string,
): Promise<void> {
  requireFound(
    await manager
      .createQueryBuilder(Checklist, 'entry')
      .innerJoin('entry.project', 'project')
      .select('entry.id')
      .where(
        'entry.id = :entryId AND project.id = :projectId AND entry.deletedAt IS NULL',
        { entryId, projectId },
      )
      .setLock('pessimistic_write', undefined, ['entry'])
      .getOne(),
  );
}

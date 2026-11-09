import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import { checklistDefinitionChanged } from '../../rules/checklist-definition-changed.js';
import type { EntityManager } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { ProjectStatus } from '../../../projects/entities/project-status.entity.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { removeWizardChecklistDependencies } from './remove-wizard-dependencies.js';
import type { EditTaskChecklistDto } from '../../dtos/updates/edit-task-submission.dto.js';
import type { UploadedTaskFile } from '../../interfaces/uploaded-task-file.js';
import { findTaskByPublicId } from '../../queries/shared/task-entities.js';
import { assertOpenParent } from '../../queries/shared/assert-open-parent.js';
import { updateChecklistEntry } from '../checklists/update-checklist-entry.js';
import { editWizardDocuments } from './edit-wizard-documents.js';

export async function editWizardChecklists(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  items: EditTaskChecklistDto[],
  uploads: UploadedTaskFile[],
): Promise<Map<string, string>> {
  const task = requireFound(
    await findTaskByPublicId(manager, projectId, taskId),
  );
  const existing = await manager.find(Checklist, {
    where: { task: { id: taskId } },
    order: { rank: 'ASC', id: 'ASC' },
  });
  const ids = items.flatMap((item) => (item.id ? [item.id] : []));
  if (
    new Set(ids).size !== ids.length ||
    new Set(items.map((item) => item.localId ?? item.id)).size !== items.length
  )
    throw new DomainError('DUPLICATE_LOCAL_ID', 400);
  for (const row of existing)
    if (!row.deletedAt && !ids.includes(row.id)) {
      await removeWizardChecklistDependencies(
        manager,
        projectId,
        userId,
        row.pkid,
      );
      await editWizardDocuments(
        manager,
        projectId,
        taskId,
        userId,
        [],
        uploads,
        row.id,
      );
      await updateChecklistEntry(manager, projectId, row.id, userId, {
        expectedRevision: row.revision,
        deleted: true,
      });
    }
  const sameOrder =
    existing
      .filter((row) => !row.deletedAt)
      .map((row) => row.id)
      .join(',') === items.map((item) => item.id ?? '').join(',');
  const localIds = new Map<string, string>();
  for (const [rank, item] of items.entries()) {
    let id = item.id;
    if (id) {
      const row = existing.find((row) => row.id === id && !row.deletedAt);
      if (!row) throw new DomainError('INVALID_CHECKLIST_OWNER', 400);
      assertRevision(row.revision, requireFound(item.expectedRevision));
      const desiredRank = sameOrder ? row.rank : rank;
      if (checklistDefinitionChanged(row, item, desiredRank))
        await updateChecklistEntry(manager, projectId, id, userId, {
          expectedRevision: row.revision,
          title: item.title,
          description: item.description,
          rank: desiredRank,
        });
    } else {
      if (!item.title || !item.localId)
        throw new DomainError('CHECKLIST_TITLE_AND_LOCAL_ID_REQUIRED', 400);
      await assertOpenParent(manager, projectId, taskId);
      const status = requireFound(
        await manager.findOneBy(ProjectStatus, {
          project: { id: projectId },
          canonical: true,
          stage: 'TODO',
        }),
      );
      id = (
        await manager.save(
          Checklist,
          manager.create(Checklist, {
            project: task.project,
            task,
            title: item.title,
            description: item.description,
            rank,
            status,
            effectiveStage: 'TODO',
          }),
        )
      ).id;
    }
    localIds.set(requireFound(item.localId ?? item.id), id);
    if (
      [
        item.durationDays,
        item.earliestStartDate,
        item.manualStartDate,
        item.manualFinishDate,
      ].some((value) => value !== undefined)
    )
      await manager.update(
        Checklist,
        { id },
        {
          durationDays:
            item.durationDays === undefined
              ? undefined
              : String(item.durationDays),
          earliestStartDate: item.earliestStartDate,
          manualStartDate: item.manualStartDate,
          manualFinishDate: item.manualFinishDate,
        },
      );
    if (item.deliverables !== undefined)
      await editWizardDocuments(
        manager,
        projectId,
        taskId,
        userId,
        item.deliverables,
        uploads,
        id,
      );
  }
  return localIds;
}

import type { EntityManager } from 'typeorm';
import { assertRevision } from '../../../common/concurrency/assert-revision.js';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { ProjectStatus } from '../../../projects/entities/project-status.entity.js';
import type { EditTaskChecklistDto } from '../../dtos/tasks/edit-task-submission.dto.js';
import { Checklist } from '../../entities/checklist.entity.js';
import type { IChecklistEditContext } from '../../interfaces/checklist-edit-context.interface.js';
import { assertScheduleEditable } from '../../queries/scheduling/schedule-access.js';
import { scheduleFieldsChanged } from '../../rules/scheduling/schedule-fields-changed.js';
import { assertOpenParent } from '../../queries/shared/assert-open-parent.js';
import { checklistDefinitionChanged } from '../../rules/checklists/checklist-definition-changed.js';
import { updateChecklistEntry } from '../checklists/update-checklist-entry.js';
import { replaceChecklistDeliverables } from './edit-wizard-documents.js';
import { removeWizardChecklistDependencies } from './remove-wizard-dependencies.js';

export async function removeChecklistEntry(
  manager: EntityManager,
  context: IChecklistEditContext,
  row: Checklist,
) {
  const { projectId, userId, task, uploads: stagedFiles } = context;
  const taskId = task.id;
  await removeWizardChecklistDependencies(manager, projectId, userId, row.pkid);
  await replaceChecklistDeliverables(
    manager,
    projectId,
    taskId,
    userId,
    [],
    stagedFiles,
    row.id,
  );
  await updateChecklistEntry(manager, projectId, row.id, userId, {
    expectedRevision: row.revision,
    deleted: true,
  });
}

export async function saveChecklistDefinition(
  manager: EntityManager,
  context: IChecklistEditContext,
  item: EditTaskChecklistDto,
  rank: number,
): Promise<string> {
  const { projectId, userId, task, existingById, preserveRanks } = context;
  const taskId = task.id;
  let id = item.id;
  if (id) {
    const row = existingById.get(id);
    if (!row || row.deletedAt)
      throw new DomainError('INVALID_CHECKLIST_OWNER', 400);
    assertRevision(row.revision, requireFound(item.expectedRevision));
    const desiredRank = preserveRanks ? row.rank : rank;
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
  return id;
}

export async function saveChecklistSchedule(
  manager: EntityManager,
  projectId: string,
  id: string,
  item: EditTaskChecklistDto,
) {
  if (
    ![
      item.durationDays,
      item.earliestStartDate,
      item.manualStartDate,
      item.manualFinishDate,
    ].some((value) => value !== undefined)
  )
    return;
  const row = requireFound(
    await manager.findOneBy(Checklist, {
      id,
      project: { id: projectId },
    }),
  );
  if (!scheduleFieldsChanged(row, item)) return;
  await assertScheduleEditable(manager, projectId, 'checklist', id);
  await manager.update(
    Checklist,
    { id },
    {
      durationDays:
        item.durationDays === undefined ? undefined : String(item.durationDays),
      earliestStartDate: item.earliestStartDate,
      manualStartDate: item.manualStartDate,
      manualFinishDate: item.manualFinishDate,
    },
  );
}

import type { EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import type { EditTaskChecklistDto } from '../../dtos/tasks/edit-task-submission.dto.js';
import { Checklist } from '../../entities/checklist.entity.js';
import type { IChecklistEditContext } from '../../interfaces/checklist-edit-context.interface.js';
import type { IStagedTaskFile } from '../../interfaces/staged-task-file.interface.js';
import { findTaskByPublicId } from '../../queries/shared/task-entities.js';
import { planChecklistChanges } from '../../rules/checklists/plan-checklist-changes.js';
import { replaceChecklistDeliverables } from './edit-wizard-documents.js';
import {
  removeChecklistEntry,
  saveChecklistDefinition,
  saveChecklistSchedule,
} from './wizard-checklist-records.js';

export async function editWizardChecklists(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  items: EditTaskChecklistDto[],
  stagedFiles: IStagedTaskFile[],
): Promise<Map<string, string>> {
  const task = requireFound(
    await findTaskByPublicId(manager, projectId, taskId),
  );
  const existing = await manager.find(Checklist, {
    where: { task: { id: taskId } },
    order: { rank: 'ASC', id: 'ASC' },
  });
  const plan = planChecklistChanges(existing, items);
  const existingById = new Map(existing.map((row) => [row.id, row]));
  const context: IChecklistEditContext = {
    projectId,
    userId,
    task,
    existingById,
    uploads: stagedFiles,
    preserveRanks: plan.preserveRanks,
  };
  for (const id of plan.removedIds) {
    const row = requireFound(existingById.get(id));
    await removeChecklistEntry(manager, context, row);
  }
  const checklistIdByLocalId = new Map<string, string>();
  for (const [rank, item] of items.entries()) {
    const id = await saveChecklistDefinition(manager, context, item, rank);
    checklistIdByLocalId.set(requireFound(item.localId ?? item.id), id);
    await saveChecklistSchedule(manager, projectId, id, item);
    if (item.deliverables !== undefined)
      await replaceChecklistDeliverables(
        manager,
        projectId,
        taskId,
        userId,
        item.deliverables,
        stagedFiles,
        id,
      );
  }
  return checklistIdByLocalId;
}

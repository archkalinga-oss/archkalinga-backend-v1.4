import type { EntityManager } from "typeorm";
import { ChecklistEntry } from "../entities/checklist-entry.entity.js";
import { ChecklistSubmission } from "../entities/checklist-submission.entity.js";
import { DomainError, requireFound } from "../../common/errors/domain-error.js";
import {
  requireTaskAccess,
  requireManager,
} from "../../tasks/queries/access.js";
import { assertRevision } from "../../request-retries/saved-request-results.js";
import { recordActivityAndQueueDelivery } from "../../activity/record-activity.js";
import { recalculateProject } from "../../scheduling/services/recalculate-project.js";
import type { UpdateChecklistEntryDto } from "../dtos/update-checklist-entry.dto.js";

export async function updateChecklistEntry(
  manager: EntityManager,
  projectId: string,
  entryId: string,
  userId: string,
  input: UpdateChecklistEntryDto,
) {
  const entry = requireFound(
    await manager.findOne(ChecklistEntry, {
      relations: { task: true, linkedChildTask: true },
      select: {
        task: { id: true, pkid: true },
        linkedChildTask: { id: true, pkid: true },
      },
      where: { id: entryId, project: { id: projectId } },
    }),
  );
  if (entry.deletedAt) throw new DomainError("NOT_FOUND", 404);
  requireManager(
    await requireTaskAccess(manager, projectId, entry.task!.id, userId),
  );
  assertRevision(entry.revision, input.expectedRevision);
  if (
    (entry.linkedChildTask?.id ?? null) ||
    entry.effectiveStage === "DONE" ||
    entry.effectiveStage === "IN_REVIEW"
  )
    throw new DomainError("CHECKLIST_DEFINITION_LOCKED");
  if (
    input.deleted &&
    (await manager.countBy(ChecklistSubmission, {
      checklistEntry: { id: entryId },
    }))
  )
    throw new DomainError("HISTORICAL_WORK_CANNOT_BE_DELETED");
  await manager.update(
    ChecklistEntry,
    { id: entryId },
    {
      title: input.title,
      description: input.description,
      rank: input.rank,
      deletedAt: input.deleted ? new Date() : undefined,
      revision: entry.revision + 1,
    },
  );
  if (input.deleted)
    await recalculateProject(manager, projectId, userId, "CHECKLIST_DELETED");
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId: entry.task!.id,
    eventType: input.deleted ? "CHECKLIST_DELETED" : "CHECKLIST_EDITED",
    resourceType: "CHECKLIST",
    resourceId: entryId,
    before: {
      title: entry.title,
      description: entry.description,
      rank: entry.rank,
    },
    after: input,
  });
  return { id: entryId, revision: entry.revision + 1 };
}

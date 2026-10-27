import { taskUserReferences } from "../queries/task-user-references.js";
import { publicTaskFields } from "../queries/public-task-fields.js";
import { createTaskRecord } from "./create-task-record.js";
import { In, type EntityManager } from "typeorm";
import { Task } from "../entities/task.entity.js";
import { TaskAssignee } from "../entities/task-assignee.entity.js";
import { ChecklistEntry } from "../../checklists/entities/checklist-entry.entity.js";
import { ProjectStatus } from "../../projects/entities/project-status.entity.js";
import { TaskDependency } from "../../scheduling/entities/task-dependency.entity.js";
import { DomainError, requireFound } from "../../common/errors/domain-error.js";
import { queryRows } from "../../database/query.js";
import { recordActivityAndQueueDelivery } from "../../activity/record-activity.js";
import {
  findSavedRequestResult,
  saveRequestResult,
} from "../../request-retries/saved-request-results.js";
import type { RequestResultScope } from "../../request-retries/interfaces/request-result-scope.js";
import {
  requireProjectAccess,
  requireTaskAccess,
  requireManager,
  hasPermission,
  validateAssignees,
} from "../queries/access.js";
import { loadProjectProgress } from "../queries/calculate-project-progress.js";
import { recalculateProject } from "../../scheduling/services/recalculate-project.js";
import type { CreateTaskDto } from "../dtos/create-task.dto.js";

export async function createTask(
  manager: EntityManager,
  projectId: string,
  userId: string,
  input: CreateTaskDto,
  options: { recalculate?: boolean } = {},
): Promise<{ taskId: string; replayed: boolean }> {
  const access = await requireProjectAccess(manager, projectId, userId);
  validateAliases(input);
  const userIds =
    input.assignedMembers?.map((member) => member.userId) ??
    (await resolveMemberships(
      manager,
      projectId,
      input.assigneeMembershipIds ?? [],
    ));
  const {
    assignedMembers: _assignedMembers,
    assigneeMembershipIds: _membershipIds,
    checklistItems: _checklistItems,
    ...fields
  } = input;
  const request = {
    ...fields,
    parentTaskId: input.parentTaskId ?? null,
    description: input.description ?? "",
    assigneeUserIds: userIds,
    checklist: (
      input.checklist ??
      input.checklistItems?.map((item) => ({
        title: item.text,
        orderIndex: item.orderIndex,
      })) ??
      []
    ).map((entry) => ({
      ...entry,
      description: "description" in entry ? (entry.description ?? "") : "",
    })),
  };
  const scope: RequestResultScope = {
    projectId,
    actorUserId: userId,
    scope: "PROJECT",
    operationName: "CREATE_TASK",
    idempotencyKey: input.idempotencyKey,
  };
  const saved = await findSavedRequestResult(manager, scope, request);
  if (saved !== undefined) {
    if (
      typeof saved !== "object" ||
      saved === null ||
      !("taskId" in saved) ||
      typeof saved.taskId !== "string"
    )
      throw new Error("Invalid saved task result");
    await requireTaskAccess(manager, projectId, saved.taskId, userId);
    return { taskId: saved.taskId, replayed: true };
  }
  if (input.parentTaskId) {
    requireManager(
      await requireTaskAccess(manager, projectId, input.parentTaskId, userId),
    );
    await assertOpenParent(manager, projectId, input.parentTaskId);
  } else if (!hasPermission(access.permissions, "tasks.create"))
    throw new DomainError("TASK_CREATION_FORBIDDEN", 403);
  await validateAssignees(manager, projectId, userIds);
  await validateClassifications(manager, projectId, input);
  const dependencies =
    input.dependencies ??
    input.dependencyIds?.map((dependsOnTaskId) => ({ dependsOnTaskId }));
  if (
    new Set(dependencies?.map((edge) => edge.dependsOnTaskId)).size !==
    (dependencies?.length ?? 0)
  )
    throw new DomainError("DUPLICATE_PREDECESSOR");
  for (const edge of dependencies ?? [])
    await requireTaskAccess(manager, projectId, edge.dependsOnTaskId, userId);
  const task = await createTaskRecord(manager, projectId, userId, input);
  const assignees = await taskUserReferences(manager, userIds);
  for (const assignedId of userIds)
    await manager.insert(TaskAssignee, {
      project: { pkid: task.project!.pkid },
      task: { pkid: task.pkid },
      user: { pkid: requireFound(assignees.get(assignedId)).pkid },
    });
  const todo = requireFound(
    await manager.findOneBy(ProjectStatus, {
      project: { id: projectId },
      canonical: true,
      stage: "TODO",
    }),
  );
  const checklist =
    input.checklist ??
    input.checklistItems?.map((item) => ({
      title: item.text,
      description: "",
      orderIndex: item.orderIndex,
    })) ??
    [];
  const ranks = checklist.map((entry, index) => entry.orderIndex ?? index);
  if (new Set(ranks).size !== ranks.length)
    throw new DomainError("DUPLICATE_CHECKLIST_ORDER");
  for (const [index, entry] of checklist.entries())
    await manager.insert(ChecklistEntry, {
      project: { pkid: task.project!.pkid },
      task: { pkid: task.pkid },
      title: entry.title,
      description: entry.description,
      rank: entry.orderIndex ?? index,
      status: { pkid: todo.pkid },
      effectiveStage: "TODO",
    });
  const predecessorIds =
    dependencies?.map((edge) => edge.dependsOnTaskId) ?? [];
  const predecessors = predecessorIds.length
    ? await manager.find(Task, {
        select: { id: true, pkid: true },
        where: {
          id: In(predecessorIds),
          project: { pkid: task.project!.pkid },
        },
      })
    : [];
  const predecessorsById = new Map(predecessors.map((item) => [item.id, item]));
  for (const edge of dependencies ?? [])
    await manager.insert(TaskDependency, {
      project: { pkid: task.project!.pkid },
      predecessor: {
        pkid: requireFound(predecessorsById.get(edge.dependsOnTaskId)).pkid,
      },
      successor: { pkid: task.pkid },
      type:
        "dependencyType" in edge && typeof edge.dependencyType === "string"
          ? edge.dependencyType
          : "FS",
      lagDays: String("lagDays" in edge ? (edge.lagDays ?? 0) : 0),
    });
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId: task.id,
    eventType: "TASK_CREATED",
    resourceType: "TASK",
    resourceId: task.id,
    after: publicTaskFields(task),
    metadata: { manualScheduleReason: input.manualScheduleReason ?? null },
  });
  if (input.plannedStartDate || input.plannedEndDate)
    await recordActivityAndQueueDelivery(manager, {
      projectId,
      actorUserId: userId,
      taskId: task.id,
      eventType: "SCHEDULE_OVERRIDE_CHANGED",
      resourceType: "TASK",
      resourceId: task.id,
      after: {
        manualStartDate: input.plannedStartDate ?? null,
        manualFinishDate: input.plannedEndDate ?? null,
      },
      metadata: { reason: input.manualScheduleReason },
    });
  if (options.recalculate !== false)
    await recalculateProject(manager, projectId, userId, "TASK_CREATED");
  const result = { taskId: task.id };
  await saveRequestResult(manager, scope, request, result);
  return { ...result, replayed: false };
}

export async function resolveMemberships(
  manager: EntityManager,
  projectId: string,
  ids: string[],
): Promise<string[]> {
  if (new Set(ids).size !== ids.length)
    throw new DomainError("DUPLICATE_ASSIGNEE");
  const result: string[] = [];
  for (const id of ids) {
    const member = requireFound(
      (
        await queryRows<{ user_id: string }>(
          manager,
          "select user_id from project_memberships_uuid_rows where id=$1 and project_id=$2 and active",
          [id, projectId],
        )
      )[0],
    );
    result.push(member.user_id);
  }
  return result;
}

export async function assertOpenParent(
  manager: EntityManager,
  projectId: string,
  taskId: string,
): Promise<void> {
  const progress = await loadProjectProgress(manager, projectId);
  let current: string | null = taskId;
  const seen = new Set<string>();
  while (current) {
    if (seen.has(current)) throw new DomainError("HIERARCHY_CYCLE");
    seen.add(current);
    if (progress.tasks.get(current)?.stage === "DONE")
      throw new DomainError("REOPEN_BEFORE_STRUCTURE_CHANGE");
    const row: { parent_task_id: string | null } = requireFound(
      (
        await queryRows<{ parent_task_id: string | null }>(
          manager,
          "select parent_task_id from tasks_uuid_rows where id=$1 and project_id=$2",
          [current, projectId],
        )
      )[0],
    );
    current = row.parent_task_id;
  }
}

async function validateClassifications(
  manager: EntityManager,
  projectId: string,
  input: CreateTaskDto,
): Promise<void> {
  const selections: [string, string | null | undefined][] = [
    ["project_task_types", input.taskTypeId],
    ["project_priorities", input.priorityId],
    ["project_severities", input.severityId],
  ];
  for (const [table, id] of selections)
    if (id)
      requireFound(
        (
          await queryRows<{ id: string }>(
            manager,
            `select id from ${table}_uuid_rows where id=$1 and project_id=$2 and active`,
            [id, projectId],
          )
        )[0],
      );
}

function validateAliases(input: CreateTaskDto): void {
  if (
    input.assignedMembers !== undefined &&
    input.assigneeMembershipIds !== undefined
  )
    throw new DomainError("AMBIGUOUS_ASSIGNEES", 400);
  if (input.checklist !== undefined && input.checklistItems !== undefined)
    throw new DomainError("AMBIGUOUS_CHECKLIST", 400);
  if (input.dependencies !== undefined && input.dependencyIds !== undefined)
    throw new DomainError("AMBIGUOUS_DEPENDENCIES", 400);
  const manual = Boolean(input.plannedStartDate || input.plannedEndDate);
  if (
    (manual && input.isManuallyScheduled !== true) ||
    (input.isManuallyScheduled && !manual) ||
    (manual && !input.manualScheduleReason) ||
    (!manual && input.manualScheduleReason)
  )
    throw new DomainError("INVALID_MANUAL_SCHEDULE", 400);
  if (
    input.plannedStartDate &&
    input.plannedEndDate &&
    input.plannedEndDate < input.plannedStartDate
  )
    throw new DomainError("INVALID_MANUAL_SCHEDULE", 400);
}

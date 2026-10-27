import type { EntityManager } from "typeorm";
import { queryRows } from "../../database/query.js";
import { requireFound } from "../../common/errors/domain-error.js";
import {
  assertRevision,
  findSavedRequestResult,
  saveRequestResult,
} from "../../request-retries/saved-request-results.js";
import { recordActivityAndQueueDelivery } from "../../activity/record-activity.js";
import {
  scheduleTargetAccess,
  assertScheduleEditable,
  requireScheduleAdmin,
  type TargetKind,
} from "../queries/schedule-access.js";
import { recalculateProject } from "./recalculate-project.js";
import { parseCalendarDate } from "../rules/calendar.js";
import type {
  ScheduleOverrideDto,
  AddDependencyDto,
  ScheduleRevisionDto,
} from "../dtos/scheduling.dto.js";

async function projectRevision(manager: EntityManager, projectId: string) {
  return requireFound(
    (
      await queryRows<{ schedule_input_revision: number }>(
        manager,
        "select schedule_input_revision from projects_uuid_rows where id=$1",
        [projectId],
      )
    )[0],
  ).schedule_input_revision;
}

export async function changeScheduleInputs(
  manager: EntityManager,
  projectId: string,
  userId: string,
  kind: TargetKind,
  id: string,
  input: ScheduleOverrideDto,
) {
  const access = await scheduleTargetAccess(
    manager,
    projectId,
    kind,
    id,
    userId,
    true,
  );
  const scope = {
    projectId,
    actorUserId: userId,
    operationName: "SCHEDULE_OVERRIDE",
    scope: kind === "task" ? ("TASK" as const) : ("CHECKLIST" as const),
    taskId: kind === "task" ? id : undefined,
    checklistEntryId: kind === "checklist" ? id : undefined,
    idempotencyKey: input.idempotencyKey,
  };
  const replay = await findSavedRequestResult(manager, scope, input);
  if (replay !== undefined) return replay;
  for (const date of [
    input.earliestStartDate,
    input.manualStartDate,
    input.manualFinishDate,
  ])
    if (date) parseCalendarDate(date);
  await assertScheduleEditable(manager, projectId, kind, id);
  const table = kind === "task" ? "tasks" : "checklist_entries";
  const before = requireFound(
    (
      await queryRows<{ revision: number }>(
        manager,
        `select *,earliest_start_date::text as earliest_start_date,manual_start_date::text as manual_start_date,manual_finish_date::text as manual_finish_date from ${table}_uuid_rows where id=$1 and project_id=$2`,
        [id, projectId],
      )
    )[0],
  );
  assertRevision(before.revision, input.expectedRevision);
  await manager.query(
    `update ${table} set duration_days=$1,earliest_start_date=$2,manual_start_date=$3,manual_finish_date=$4,revision=revision+1,updated_at=now() where id=$5`,
    [
      input.durationDays,
      input.earliestStartDate ?? null,
      input.manualStartDate ?? null,
      input.manualFinishDate ?? null,
      id,
    ],
  );
  const result = await recalculateProject(
    manager,
    projectId,
    userId,
    "MANUAL_OVERRIDE",
  );
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId: access.task.id,
    eventType: "SCHEDULE_OVERRIDE",
    resourceType: kind.toUpperCase(),
    resourceId: id,
    before: Object.fromEntries(
      Object.entries(before).map(([key, value]) => [
        key.replace(/_([a-z])/g, (_match: string, letter: string) =>
          letter.toUpperCase(),
        ),
        value,
      ]),
    ),
    after: input,
    metadata: { reason: input.reason, ...result },
  });
  await saveRequestResult(manager, scope, input, result);
  return result;
}

export async function addDependency(
  manager: EntityManager,
  projectId: string,
  userId: string,
  kind: TargetKind,
  input: AddDependencyDto,
) {
  const access = await scheduleTargetAccess(
    manager,
    projectId,
    kind,
    input.successorId,
    userId,
    true,
  );
  await scheduleTargetAccess(
    manager,
    projectId,
    kind,
    input.predecessorId,
    userId,
  );
  const scope = {
    projectId,
    actorUserId: userId,
    operationName: "ADD_DEPENDENCY",
    scope: "PROJECT" as const,
    idempotencyKey: input.idempotencyKey,
  };
  const payload = { kind, ...input };
  const replay = await findSavedRequestResult(manager, scope, payload);
  if (replay !== undefined) return replay;
  assertRevision(
    await projectRevision(manager, projectId),
    input.expectedRevision,
  );
  await assertScheduleEditable(manager, projectId, kind, input.successorId);
  const table =
    kind === "task" ? "task_dependencies" : "checklist_dependencies";
  const edge = requireFound(
    (
      await queryRows<{ id: string }>(
        manager,
        `insert into ${table}(project_pkid,predecessor_pkid,successor_pkid,type,lag_days) values((select pkid from projects where id=$1),(select pkid from ${kind === "task" ? "tasks" : "checklist_entries"} where id=$2),(select pkid from ${kind === "task" ? "tasks" : "checklist_entries"} where id=$3),$4,$5) returning id`,
        [
          projectId,
          input.predecessorId,
          input.successorId,
          input.type,
          input.lagDays,
        ],
      )
    )[0],
  );
  const result = {
    dependencyId: edge.id,
    ...(await recalculateProject(
      manager,
      projectId,
      userId,
      "DEPENDENCY_ADDED",
    )),
  };
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId: access.task.id,
    eventType: "DEPENDENCY_ADDED",
    resourceType: "DEPENDENCY",
    resourceId: edge.id,
    after: input,
    metadata: result,
  });
  await saveRequestResult(manager, scope, payload, result);
  return result;
}

export async function deleteDependency(
  manager: EntityManager,
  projectId: string,
  userId: string,
  kind: TargetKind,
  id: string,
  input: ScheduleRevisionDto,
) {
  await requireScheduleAdmin(manager, projectId, userId);
  const scope = {
    projectId,
    actorUserId: userId,
    operationName: "DELETE_DEPENDENCY",
    scope: "PROJECT" as const,
    idempotencyKey: input.idempotencyKey,
  };
  const payload = { kind, id, ...input };
  const replay = await findSavedRequestResult(manager, scope, payload);
  if (replay !== undefined) return replay;
  assertRevision(
    await projectRevision(manager, projectId),
    input.expectedRevision,
  );
  const table =
    kind === "task" ? "task_dependencies" : "checklist_dependencies";
  const edge = requireFound(
    (
      await queryRows<{ successor_id: string }>(
        manager,
        `select *,earliest_start_date::text as earliest_start_date,manual_start_date::text as manual_start_date,manual_finish_date::text as manual_finish_date from ${table}_uuid_rows where id=$1 and project_id=$2`,
        [id, projectId],
      )
    )[0],
  );
  await scheduleTargetAccess(
    manager,
    projectId,
    kind,
    edge.successor_id,
    userId,
    true,
  );
  await assertScheduleEditable(manager, projectId, kind, edge.successor_id);
  await manager.query(`delete from ${table} where id=$1`, [id]);
  const result = await recalculateProject(
    manager,
    projectId,
    userId,
    "DEPENDENCY_REMOVED",
  );
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    visibility: "PROJECT",
    eventType: "DEPENDENCY_REMOVED",
    resourceType: "DEPENDENCY",
    resourceId: id,
    before: edge,
    metadata: result,
  });
  await saveRequestResult(manager, scope, payload, result);
  return result;
}

import type { EntityManager } from "typeorm";
import {
  requireTaskAccess,
  requireManager,
  requireProjectAccess,
  hasPermission,
} from "../../tasks/queries/access.js";
import { DomainError, requireFound } from "../../common/errors/domain-error.js";
import { queryRows } from "../../database/query.js";
import { loadProjectProgress } from "../../tasks/queries/calculate-project-progress.js";

export type TargetKind = "task" | "checklist";

export function targetKind(value: string): TargetKind {
  if (value !== "task" && value !== "checklist")
    throw new DomainError("INVALID_TARGET_KIND", 400);
  return value;
}

export async function scheduleTargetAccess(
  manager: EntityManager,
  projectId: string,
  kind: TargetKind,
  id: string,
  userId: string,
  manage = false,
) {
  const taskId =
    kind === "task"
      ? id
      : requireFound(
          (
            await queryRows<{ task_id: string }>(
              manager,
              "select task_id from checklist_entries_uuid_rows where id=$1 and project_id=$2 and deleted_at is null",
              [id, projectId],
            )
          )[0],
        ).task_id;
  const access = await requireTaskAccess(manager, projectId, taskId, userId);
  if (manage) requireManager(access);
  return access;
}

export async function requireScheduleAdmin(
  manager: EntityManager,
  projectId: string,
  userId: string,
) {
  const access = await requireProjectAccess(manager, projectId, userId);
  if (
    !hasPermission(access.permissions, "scheduling.manage") ||
    !hasPermission(access.permissions, "tasks.read_all")
  )
    throw new DomainError("SCHEDULE_ADMIN_REQUIRED", 403);
  return access;
}

export async function assertScheduleEditable(
  manager: EntityManager,
  projectId: string,
  kind: TargetKind,
  id: string,
) {
  if (kind === "task") {
    if (
      requireFound(
        (await loadProjectProgress(manager, projectId)).tasks.get(id),
      ).stage === "DONE"
    )
      throw new DomainError("REOPEN_BEFORE_SCHEDULE_CHANGE");
    return;
  }
  const entry = requireFound(
    (
      await queryRows<{
        effective_stage: string;
        linked_child_task_id: string | null;
      }>(
        manager,
        "select effective_stage,linked_child_task_id from checklist_entries_uuid_rows where id=$1 and project_id=$2",
        [id, projectId],
      )
    )[0],
  );
  if (entry.linked_child_task_id)
    throw new DomainError("BRANCHED_SOURCE_READ_ONLY");
  if (entry.effective_stage === "DONE")
    throw new DomainError("REOPEN_BEFORE_SCHEDULE_CHANGE");
}

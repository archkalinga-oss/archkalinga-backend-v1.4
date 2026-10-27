import type { EntityManager } from "typeorm";
import { queryRows } from "../../database/query.js";
import {
  computeProjectProgress,
  type ProgressTask,
  type ProgressChecklistEntry,
} from "../rules/progress-rollup.js";

export async function loadProjectProgress(
  manager: EntityManager,
  projectId: string,
) {
  const tasks = await queryRows<ProgressTask>(
    manager,
    'select id,parent_task_id as "parentId" from tasks_uuid_rows where project_id=$1 and deleted_at is null',
    [projectId],
  );
  const entries = await queryRows<ProgressChecklistEntry>(
    manager,
    'select id,task_id as "taskId",effective_stage as stage,linked_child_task_id as "branchedTaskId" from checklist_entries_uuid_rows where project_id=$1 and deleted_at is null',
    [projectId],
  );
  return computeProjectProgress(tasks, entries);
}

import type { EntityManager } from 'typeorm';
import { DomainError, requireFound } from '../../common/errors/domain-error.js';
import {
  requireTaskAccess,
  requireManager,
  validateAssignees,
} from '../queries/access.js';
import { queryRows } from '../../database/query.js';
import { assertRevision } from '../../request-retries/saved-request-results.js';
import { recordActivityAndQueueDelivery } from '../../activity/record-activity.js';
import { recalculateProject } from '../../scheduling/services/recalculate-project.js';
import { loadProjectProgress } from '../queries/calculate-project-progress.js';
import { assertOpenParent } from './create-task.js';
import type {
  MoveTaskDto,
  ClassifyTaskDto,
} from '../dtos/task-structure.dto.js';

export async function moveTask(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  input: MoveTaskDto,
) {
  const access = await requireTaskAccess(manager, projectId, taskId, userId);
  requireManager(access);
  assertRevision(access.task.revision, input.expectedRevision);
  const linked = await queryRows<{ id: string }>(
    manager,
    'select id from checklist_entries_uuid_rows where linked_child_task_id=$1',
    [taskId],
  );
  if (linked.length && input.parentTaskId !== access.task.parent_task_id)
    throw new DomainError('BRANCH_PARENT_IMMUTABLE');
  if (input.parentTaskId) {
    requireManager(
      await requireTaskAccess(manager, projectId, input.parentTaskId, userId),
    );
    if (
      input.parentTaskId !== access.task.parent_task_id &&
      (await loadProjectProgress(manager, projectId)).tasks.get(taskId)
        ?.stage !== 'DONE'
    )
      await assertOpenParent(manager, projectId, input.parentTaskId);
    const ancestors = await queryRows<{ id: string }>(
      manager,
      `with recursive parents as(select id,parent_task_id,array[id] as path from tasks_uuid_rows where id=$1 and project_id=$2 union all select t.id,t.parent_task_id,p.path||t.id from tasks_uuid_rows t join parents p on t.id=p.parent_task_id where t.project_id=$2 and not t.id=any(p.path))select id from parents`,
      [input.parentTaskId, projectId],
    );
    if (ancestors.some((parent) => parent.id === taskId))
      throw new DomainError('HIERARCHY_CYCLE');
    if (ancestors.length > 2000) throw new DomainError('WORK_GRAPH_LIMIT', 422);
  }
  await manager.query(
    'update tasks set parent_task_pkid=(select pkid from tasks where id=$1),rank=$2,revision=revision+1,updated_at=now() where id=$3',
    [input.parentTaskId, input.rank, taskId],
  );
  await recalculateProject(manager, projectId, userId, 'TASK_MOVED');
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId,
    eventType: 'TASK_MOVED',
    resourceType: 'TASK',
    resourceId: taskId,
    before: {
      parentTaskId: access.task.parent_task_id,
      rank: access.task.rank,
    },
    after: input,
  });
}

export async function deleteEmptyTask(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  expectedRevision: number,
) {
  const access = await requireTaskAccess(manager, projectId, taskId, userId);
  requireManager(access);
  assertRevision(access.task.revision, expectedRevision);
  if (
    (
      await queryRows(
        manager,
        'select id from task_dependencies_uuid_rows where predecessor_id=$1 or successor_id=$1 limit 1',
        [taskId],
      )
    ).length
  )
    throw new DomainError('REMOVE_DEPENDENCIES_BEFORE_DELETE');
  const children = await queryRows(
    manager,
    `select id from tasks_uuid_rows where parent_task_id=$1 and deleted_at is null union all select id from checklist_entries_uuid_rows where task_id=$1 or linked_child_task_id=$1`,
    [taskId],
  );
  if (children.length) throw new DomainError('ONLY_EMPTY_TASK_CAN_BE_DELETED');
  const history = await queryRows(
    manager,
    `select id from task_documents_uuid_rows where task_id=$1 union all select id from change_requests_uuid_rows where task_id=$1 union all select id from task_comments_uuid_rows where task_id=$1`,
    [taskId],
  );
  if (history.length)
    throw new DomainError('HISTORICAL_WORK_CANNOT_BE_DELETED');
  await manager.query(
    'update tasks set deleted_at=now(),revision=revision+1 where id=$1',
    [taskId],
  );
  await recalculateProject(manager, projectId, userId, 'TASK_DELETED');
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId,
    eventType: 'TASK_DELETED',
    resourceType: 'TASK',
    resourceId: taskId,
  });
}

export async function inheritParentTaskReportee(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  expectedRevision: number,
) {
  const access = await requireTaskAccess(manager, projectId, taskId, userId);
  requireManager(access);
  assertRevision(access.task.revision, expectedRevision);
  if (!access.task.parent_task_id)
    throw new DomainError('ROOT_REPORTEE_REQUIRED');
  const parent = requireFound(
    (
      await queryRows<{ reportee_user_id: string }>(
        manager,
        'select reportee_user_id from tasks_uuid_rows where id=$1 and project_id=$2 and deleted_at is null',
        [access.task.parent_task_id, projectId],
      )
    )[0],
  );
  await validateAssignees(manager, projectId, [parent.reportee_user_id]);
  await manager.query(
    'update tasks set reportee_user_pkid=(select pkid from users where id=$1),revision=revision+1 where id=$2',
    [parent.reportee_user_id, taskId],
  );
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId,
    eventType: 'TASK_REPORTEE_CHANGED',
    resourceType: 'TASK',
    resourceId: taskId,
    before: { reporteeUserId: access.task.reportee_user_id },
    after: { reporteeUserId: parent.reportee_user_id },
  });
}

export async function classifyTask(
  manager: EntityManager,
  projectId: string,
  taskId: string,
  userId: string,
  input: ClassifyTaskDto,
) {
  const access = await requireTaskAccess(manager, projectId, taskId, userId);
  requireManager(access);
  assertRevision(access.task.revision, input.expectedRevision);
  if (new Set(input.labelIds).size !== input.labelIds.length)
    throw new DomainError('DUPLICATE_LABEL', 400);
  const references: [string, string | null | undefined][] = [
    ['project_task_types', input.taskTypeId],
    ['project_priorities', input.priorityId],
    ['project_severities', input.severityId],
    ...input.labelIds.map((id) => ['project_labels', id] as [string, string]),
  ];
  for (const [table, id] of references)
    if (
      id &&
      !(
        await queryRows(
          manager,
          `select id from ${table}_uuid_rows where id=$1 and project_id=$2 and active`,
          [id, projectId],
        )
      ).length
    )
      throw new DomainError('INVALID_CLASSIFICATION', 400);
  await manager.query(
    'update tasks set task_type_pkid=(select pkid from project_task_types where id=$1),priority_pkid=(select pkid from project_priorities where id=$2),severity_pkid=(select pkid from project_severities where id=$3),revision=revision+1 where id=$4',
    [input.taskTypeId, input.priorityId, input.severityId, taskId],
  );
  await manager.query(
    'delete from task_labels where task_pkid=(select pkid from tasks where id=$1)',
    [taskId],
  );
  for (const labelId of input.labelIds)
    await manager.query(
      'insert into task_labels(project_pkid,task_pkid,label_pkid) values((select pkid from projects where id=$1),(select pkid from tasks where id=$2),(select pkid from project_labels where id=$3))',
      [projectId, taskId, labelId],
    );
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId,
    eventType: 'TASK_CLASSIFIED',
    resourceType: 'TASK',
    resourceId: taskId,
    after: input,
  });
}

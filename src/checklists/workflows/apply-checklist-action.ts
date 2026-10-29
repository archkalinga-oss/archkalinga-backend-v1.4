import type { SubmissionRow } from '../interfaces/submission-row.js';
import type { StatusRow } from '../interfaces/status-row.js';
import type { EntityManager } from 'typeorm';
import { queryRows } from '../../database/query.js';
import { DomainError, requireFound } from '../../common/errors/domain-error.js';
import { requireTaskAccess } from '../../tasks/queries/access.js';
import {
  assertRevision,
  findSavedRequestResult,
  saveRequestResult,
} from '../../request-retries/saved-request-results.js';
import type { RequestResultScope } from '../../request-retries/interfaces/request-result-scope.js';
import { recordActivityAndQueueDelivery } from '../../activity/record-activity.js';
import {
  evaluateChecklistTransition,
  type ChecklistAction,
  type Stage,
} from '../../tasks/rules/checklist-transitions.js';
import { captureSubmissionEvidence } from '../queries/capture-submission-evidence.js';
import { executionAdvisories } from '../../scheduling/queries/execution-advisories.js';
import { loadProjectProgress } from '../../tasks/queries/calculate-project-progress.js';
import type { ChecklistEntryRow } from '../interfaces/checklist-entry-row.js';
import type { ChecklistActionDto } from '../dtos/checklist-action.dto.js';

export async function applyChecklistAction(
  manager: EntityManager,
  projectId: string,
  entryId: string,
  userId: string,
  input: ChecklistActionDto,
) {
  const entry = requireFound(
    (
      await queryRows<ChecklistEntryRow>(
        manager,
        'select *,earliest_start_date::text as earliest_start_date,manual_start_date::text as manual_start_date,manual_finish_date::text as manual_finish_date from checklist_entries_uuid_rows where id=$1 and project_id=$2 and deleted_at is null for update',
        [entryId, projectId],
      )
    )[0],
  );
  const access = await requireTaskAccess(
    manager,
    projectId,
    entry.task_id,
    userId,
  );
  const scope: RequestResultScope = {
    projectId,
    actorUserId: userId,
    operationName: input.action,
    scope: 'CHECKLIST',
    checklistEntryId: entryId,
    idempotencyKey: input.idempotencyKey,
  };
  const saved = await findSavedRequestResult(manager, scope, input);
  if (saved !== undefined) {
    const progress = await loadProjectProgress(manager, projectId);
    const advisories = await executionAdvisories(manager, projectId, progress);
    return {
      replayed: true,
      receipt: saved,
      current: publicEntry(entry),
      advisories: advisories.get(entryId) ?? [],
    };
  }
  assertRevision(entry.revision, input.expectedRevision);
  if (entry.linked_child_task_id)
    throw new DomainError('BRANCHED_SOURCE_NOT_EXECUTABLE');
  const attempts = await queryRows<SubmissionRow>(
    manager,
    'select id,outcome,attempt_number from checklist_submissions_uuid_rows where checklist_entry_id=$1 order by attempt_number desc',
    [entryId],
  );
  const pending = attempts.find((attempt) => attempt.outcome === 'PENDING');
  const accepted = attempts.find((attempt) => attempt.outcome === 'ACCEPTED');
  const statuses = await queryRows<StatusRow>(
    manager,
    'select id,stage,canonical from project_statuses_uuid_rows where project_id=$1 and active',
    [projectId],
  );
  const canonical = (stage: Stage) =>
    requireFound(
      statuses.find((status) => status.canonical && status.stage === stage),
    ).id;
  const action = buildAction(input, statuses, canonical);
  if (input.action === 'PLACE' && !access.isAssignee && !access.isReportee)
    throw new DomainError('PLACEMENT_AUTHORITY_REQUIRED', 403);
  const transition =
    input.action === 'PLACE'
      ? {
          stage: entry.effective_stage,
          statusId: entry.status_id,
          attemptAction: 'NONE' as const,
        }
      : evaluateChecklistTransition(
          {
            stage: entry.effective_stage,
            statusId: entry.status_id,
            branchedTaskId: null,
            pendingAttemptId: pending?.id ?? null,
            acceptedAttemptId: accepted?.id ?? null,
          },
          {
            activeMember: true,
            isAssignee: access.isAssignee,
            isReportee: access.isReportee,
          },
          action,
        );
  let submissionId = pending?.id;
  if (transition.attemptAction === 'CREATE') {
    const attempt = requireFound(
      (
        await queryRows<{ id: string }>(
          manager,
          `insert into checklist_submissions(project_pkid,checklist_entry_pkid,attempt_number,submitted_by_user_pkid,note) values((select pkid from projects where id=$1),(select pkid from checklist_entries where id=$2),$3,(select pkid from users where id=$4),$5) returning id`,
          [
            projectId,
            entryId,
            (attempts[0]?.attempt_number ?? 0) + 1,
            userId,
            input.note ?? null,
          ],
        )
      )[0],
    );
    submissionId = attempt.id;
    await captureSubmissionEvidence(manager, projectId, entryId, attempt.id);
  } else if (transition.attemptAction !== 'NONE') {
    const outcome =
      transition.attemptAction === 'ACCEPT'
        ? 'ACCEPTED'
        : transition.attemptAction === 'REJECT'
          ? 'REJECTED'
          : 'WITHDRAWN';
    await manager.query(
      `update checklist_submissions set outcome=$1,decided_by_user_pkid=(select pkid from users where id=$2),decided_at=now(),decision_reason=$3 where id=$4 and outcome='PENDING'`,
      [outcome, userId, input.note ?? null, requireFound(pending).id],
    );
  }
  const rank = await resolveRank(
    manager,
    projectId,
    entry,
    input,
    transition.statusId,
  );
  const current = requireFound(
    (
      await queryRows<ChecklistEntryRow>(
        manager,
        `update checklist_entries set rank=$1,status_pkid=(select pkid from project_statuses where id=$2),effective_stage=$3,revision=revision+1,updated_at=now() where id=$4 returning checklist_entries.id,(select id from projects ref where ref.pkid=checklist_entries.project_pkid) as project_id,(select id from tasks ref where ref.pkid=checklist_entries.task_pkid) as task_id,checklist_entries.title,checklist_entries.description,checklist_entries.rank,(select id from project_statuses ref where ref.pkid=checklist_entries.status_pkid) as status_id,checklist_entries.effective_stage,(select id from tasks ref where ref.pkid=checklist_entries.linked_child_task_pkid) as linked_child_task_id,checklist_entries.deleted_at,checklist_entries.duration_days,checklist_entries.earliest_start_date,checklist_entries.manual_start_date,checklist_entries.manual_finish_date,checklist_entries.revision,checklist_entries.updated_at,checklist_entries.created_at,earliest_start_date::text as earliest_start_date,manual_start_date::text as manual_start_date,manual_finish_date::text as manual_finish_date`,
        [rank, transition.statusId, transition.stage, entryId],
      )
    )[0],
  );
  await recordActivityAndQueueDelivery(manager, {
    projectId,
    actorUserId: userId,
    taskId: entry.task_id,
    eventType:
      input.action === 'REOPEN'
        ? 'CHECKLIST_REOPENED'
        : `CHECKLIST_${input.action}`,
    resourceType: 'CHECKLIST',
    resourceId: entryId,
    metadata: { submissionId, acceptedAttemptId: transition.reopenedAttemptId },
  });
  const result = {
    itemId: entryId,
    revision: current.revision,
    stage: transition.stage,
    ...(submissionId ? { submissionId } : {}),
  };
  await saveRequestResult(manager, scope, input, result);
  const progress = await loadProjectProgress(manager, projectId);
  const advisories = await executionAdvisories(manager, projectId, progress);
  return {
    replayed: false,
    receipt: result,
    current: publicEntry(current),
    taskProgress: progress.tasks.get(entry.task_id),
    advisories: advisories.get(entryId) ?? [],
  };
}

function buildAction(
  input: ChecklistActionDto,
  statuses: StatusRow[],
  canonical: (stage: Stage) => string,
): ChecklistAction {
  if (input.action === 'SUBMIT')
    return { action: 'SUBMIT', reviewStatusId: canonical('IN_REVIEW') };
  if (input.action === 'ACCEPT')
    return { action: 'ACCEPT', doneStatusId: canonical('DONE') };
  if (input.action === 'REOPEN')
    return { action: 'REOPEN', inProgressStatusId: canonical('IN_PROGRESS') };
  const target = requireFound(
    statuses.find(
      (status) =>
        status.id === (input.targetStatusId ?? canonical('IN_PROGRESS')),
    ),
  );
  if (target.stage !== 'TODO' && target.stage !== 'IN_PROGRESS')
    throw new DomainError('INVALID_ACTIVE_STATUS');
  return {
    action: input.action === 'PLACE' ? 'MOVE' : input.action,
    target: { id: target.id, stage: target.stage, custom: !target.canonical },
  };
}

async function resolveRank(
  manager: EntityManager,
  projectId: string,
  entry: ChecklistEntryRow,
  input: ChecklistActionDto,
  statusId: string,
): Promise<number> {
  if (input.rank !== undefined && input.placement !== undefined)
    throw new DomainError('AMBIGUOUS_PLACEMENT');
  if (input.action === 'PLACE' && input.rank === undefined && !input.placement)
    throw new DomainError('PLACEMENT_AUTHORITY_REQUIRED', 403);
  if (!input.placement) return input.rank ?? entry.rank;
  const entries = await queryRows<{ id: string; rank: number }>(
    manager,
    'select id,rank from checklist_entries_uuid_rows where project_id=$1 and task_id=$2 and status_id=$3 and deleted_at is null and id<>$4 order by rank,id',
    [projectId, entry.task_id, statusId, entry.id],
  );
  const index =
    input.placement.beforeItemId === null
      ? entries.length
      : entries.findIndex((row) => row.id === input.placement!.beforeItemId);
  if (index < 0) throw new DomainError('NOT_FOUND', 404);
  entries.splice(index, 0, { id: entry.id, rank: index });
  for (let rank = 0; rank < entries.length; rank++)
    if (entries[rank]?.id !== entry.id)
      await manager.query('update checklist_entries set rank=$1 where id=$2', [
        rank,
        entries[rank]?.id,
      ]);
  return index;
}

function publicEntry(entry: ChecklistEntryRow) {
  return Object.fromEntries(
    Object.entries(entry).map(([key, value]) => [
      key.replace(/_([a-z])/g, (_match: string, letter: string) =>
        letter.toUpperCase(),
      ),
      value,
    ]),
  );
}

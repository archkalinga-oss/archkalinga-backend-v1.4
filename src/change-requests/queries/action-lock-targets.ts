import type { EntityManager } from "typeorm";
import { queryRows } from "../../database/query.js";
import type { ChangeRequestActionDto } from "../dtos/change-request.dto.js";

/** Resolve affected people without taking locks; recheck after acquiring the project lock. */
export async function actionLockTargets(
  manager: EntityManager,
  projectId: string,
  requestId: string,
  input: ChangeRequestActionDto,
): Promise<string[]> {
  if (input.action === "ASSIGN_REVIEWER")
    return input.reviewerUserId ? [input.reviewerUserId] : [];
  if (input.action === "REOPEN" || input.action === "SUBMIT_REVISION") {
    const reviewers = await queryRows<{ userId: string }>(
      manager,
      `select review.reviewer_user_id as "userId" from change_request_reviews_uuid_rows review
  join change_requests_uuid_rows request on request.id=review.change_request_id and request.review_round=review.review_round
  where request.id=$1 and request.project_id=$2`,
      [requestId, projectId],
    );
    return reviewers.map((reviewer) => reviewer.userId);
  }
  if (input.action === "ESCALATE") {
    const parent = await queryRows<{ userId: string }>(
      manager,
      `select parent.reportee_user_id as "userId" from change_requests_uuid_rows request
  join tasks_uuid_rows task on task.id=request.task_id and task.project_id=request.project_id
  join tasks_uuid_rows parent on parent.id=task.parent_task_id and parent.project_id=task.project_id and parent.deleted_at is null
  where request.id=$1 and request.project_id=$2`,
      [requestId, projectId],
    );
    return parent.map((row) => row.userId);
  }
  return [];
}

import type { EntityManager } from "typeorm";
import { queryRows } from "../database/query.js";
import { DomainError } from "../common/errors/domain-error.js";
import { requestHash } from "./request-hash.js";
import type { RequestResultScope } from "./interfaces/request-result-scope.js";

export async function findSavedRequestResult(
  manager: EntityManager,
  scope: RequestResultScope,
  input: unknown,
): Promise<unknown | undefined> {
  const [saved] = await queryRows<{ request_hash: string; result: unknown }>(
    manager,
    `select request_hash,result from saved_request_results_uuid_rows where project_id=$1 and actor_user_id=$2 and operation_name=$3 and scope=$4
 and idempotency_key=$5 and task_id is not distinct from $6::uuid and checklist_entry_id is not distinct from $7::uuid`,
    [
      scope.projectId,
      scope.actorUserId,
      scope.operationName,
      scope.scope,
      scope.idempotencyKey,
      scope.taskId ?? null,
      scope.checklistEntryId ?? null,
    ],
  );
  if (!saved) return undefined;
  if (saved.request_hash !== requestHash(input))
    throw new DomainError("IDEMPOTENCY_KEY_REUSED");
  return saved.result;
}

export async function saveRequestResult(
  manager: EntityManager,
  scope: RequestResultScope,
  input: unknown,
  result: unknown,
): Promise<void> {
  await manager.query(
    `insert into saved_request_results(project_pkid,actor_user_pkid,operation_name,scope,idempotency_key,task_pkid,checklist_entry_pkid,request_hash,result)
 values((select pkid from projects where id=$1),(select pkid from users where id=$2),$3,$4,$5,(select pkid from tasks where id=$6),(select pkid from checklist_entries where id=$7),$8,$9::jsonb)`,
    [
      scope.projectId,
      scope.actorUserId,
      scope.operationName,
      scope.scope,
      scope.idempotencyKey,
      scope.taskId ?? null,
      scope.checklistEntryId ?? null,
      requestHash(input),
      JSON.stringify(result),
    ],
  );
}

export function assertRevision(actual: number, expected: number): void {
  if (actual !== expected) throw new DomainError("STALE_REVISION");
}

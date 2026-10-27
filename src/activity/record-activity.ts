import {
  publicAuditSnapshot,
  publicAuditMetadata,
} from "./public-audit-snapshot.js";
import { randomUUID } from "node:crypto";
import type { EntityManager } from "typeorm";
import { queryRows } from "../database/query.js";
import { requireFound } from "../common/errors/domain-error.js";
import type { ActivityInput } from "./interfaces/activity-input.js";

export async function recordActivityAndQueueDelivery(
  manager: EntityManager,
  input: ActivityInput,
): Promise<string> {
  const id = randomUUID();
  const workspaceId =
    input.workspaceId ??
    (input.projectId
      ? requireFound(
          (
            await queryRows<{ workspace_id: string }>(
              manager,
              "select workspace_id from projects_uuid_rows where id=$1",
              [input.projectId],
            )
          )[0],
        ).workspace_id
      : null);
  await manager.query(
    `insert into audit_events(id,workspace_pkid,project_pkid,actor_user_pkid,event_type,resource_type,resource_id,visibility,task_pkid,"before","after",metadata)
 values($1,(select pkid from workspaces where id=$2),(select pkid from projects where id=$3),(select pkid from users where id=$4),$5,$6,$7,$8,(select pkid from tasks where id=$9),$10::jsonb,$11::jsonb,$12::jsonb)`,
    [
      id,
      workspaceId,
      input.projectId ?? null,
      input.actorUserId,
      input.eventType,
      input.resourceType,
      input.resourceId,
      input.visibility ?? "TASK",
      input.taskId ?? null,
      JSON.stringify(publicAuditSnapshot(input.resourceType, input.before)),
      JSON.stringify(publicAuditSnapshot(input.resourceType, input.after)),
      JSON.stringify(publicAuditMetadata(input.metadata)),
    ],
  );
  await manager.query(
    `insert into event_deliveries(id,event_type,project_pkid,payload) values($1,$2,(select pkid from projects where id=$3),$4::jsonb)`,
    [
      id,
      input.eventType,
      input.projectId ?? null,
      JSON.stringify({
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        taskId: input.taskId,
        actorUserId: input.actorUserId,
      }),
    ],
  );
  return id;
}

import type { EntityManager } from "typeorm";
import { queryRows } from "../../database/query.js";
import type { DeliveryEvent } from "../interfaces/delivery-event.js";

export async function notificationDestination(
  manager: EntityManager,
  event: DeliveryEvent,
) {
  if (event.resource_type.endsWith("_INVITE"))
    return { kind: "INVITATION", id: event.resource_id };
  if (event.event_type.startsWith("CHANGE_REQUEST_")) {
    const message =
      event.resource_type === "CHANGE_REQUEST_MESSAGE"
        ? (
            await queryRows<{ change_request_id: string }>(
              manager,
              "select change_request_id from change_request_thread_messages_uuid_rows where id=$1",
              [event.resource_id],
            )
          )[0]
        : undefined;
    return {
      kind: "CHANGE_REQUEST",
      projectId: event.project_id,
      id: message?.change_request_id ?? event.resource_id,
    };
  }
  if (event.event_type === "TASK_DELETED")
    return { kind: "PROJECT", id: event.project_id };
  if (event.task_id)
    return { kind: "TASK", projectId: event.project_id, id: event.task_id };
  return { kind: "ACCOUNT_SECURITY" };
}

import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { beforeAll, afterAll, expect, it } from "vitest";
import { isolatedDatabase } from "./support/isolated-database.js";
import { Database } from "../src/database/database.js";
import { WorkspacesService } from "../src/workspaces/services/workspaces.service.js";
import { ProjectsService } from "../src/projects/services/projects.service.js";
import { NotificationsService } from "../src/notifications/services/notifications.service.js";
import { NotificationQueryDto } from "../src/notifications/dtos/notification-query.dto.js";
import { serializeOperationResponse } from "../src/common/serializers/serialize-response.js";
import type { ActorContext } from "../src/users/interfaces/actor-context.js";

let database: Awaited<ReturnType<typeof isolatedDatabase>>;

let service: NotificationsService;

const actor: ActorContext = { userId: randomUUID(), sessionId: randomUUID() };

const outsider: ActorContext = {
  userId: randomUUID(),
  sessionId: randomUUID(),
};

const notificationId = randomUUID(),
  eventId = randomUUID();

let projectId: string;

beforeAll(async () => {
  database = await isolatedDatabase();
  const db = new Database();
  Object.defineProperty(db, "dataSource", { value: database.source });
  service = new NotificationsService(db);
  for (const account of [actor, outsider]) {
    await database.source.query(
      "insert into users(id,email,display_name,password_hash) values($1,$2,'Reader','private-password')",
      [account.userId, `${account.userId}@example.test`],
    );
    await database.source.query(
      "insert into user_sessions(id,user_pkid,refresh_token_hash,expires_at) values($1,(select pkid from users where id=$2),$3,now()+interval '1 hour')",
      [
        account.sessionId,
        account.userId,
        `private-session-${account.sessionId}`,
      ],
    );
  }
  const workspace = await new WorkspacesService(db).create(actor.userId, {
    name: "Inbox relations",
  });
  const project = await new ProjectsService(db).create(
    actor.userId,
    workspace.id,
    { name: "Inbox project", timezone: "UTC" },
  );
  projectId = project.id;
  await database.source.query(
    "insert into audit_events(id,workspace_pkid,project_pkid,actor_user_pkid,event_type,resource_type,resource_id,visibility) values($1,(select pkid from workspaces where id=$2),(select pkid from projects where id=$3),(select pkid from users where id=$4),'TASK_UPDATED','PROJECT',$3,'PROJECT')",
    [eventId, workspace.id, projectId, actor.userId],
  );
  await database.source.query(
    "insert into notifications(id,user_pkid,source_event_id,kind,project_pkid,title) values($1,(select pkid from users where id=$2),$3,'TASK_UPDATED',(select pkid from projects where id=$4),'Scoped notification')",
    [notificationId, actor.userId, eventId, projectId],
  );
});

afterAll(async () => {
  await database?.close();
});

it("loads only selected relation identities and preserves UUID pagination output and null relations", async () => {
  const input = new NotificationQueryDto();
  input.limit = 1;
  const result = await service.list(actor, input);
  expect(result.items).toHaveLength(1);
  expect(result.items[0]).toMatchObject({
    id: notificationId,
    userId: actor.userId,
    projectId,
    taskId: null,
    sourceEventId: eventId,
  });
  expect(result.nextCursor).toBe(notificationId);
  const output = serializeOperationResponse(
    "NotificationsController_list",
    result,
  );
  expect(output).toHaveProperty("items.0.taskId", null);
  expect(JSON.stringify(output)).not.toMatch(
    /pkid|password|refreshTokenHash|private-session/,
  );
  input.cursor = notificationId;
  expect((await service.list(actor, input)).items).toEqual([]);
});

it("authorizes mark through the user relation and rejects a different user's UUID", async () => {
  await expect(
    service.mark(outsider, notificationId, "READ"),
  ).rejects.toMatchObject({ code: "NOT_FOUND" });
  expect(
    (await service.list(outsider, new NotificationQueryDto())).items,
  ).toEqual([]);
  await service.mark(actor, notificationId, "READ");
  expect(
    (await service.list(actor, new NotificationQueryDto())).items[0]?.readAt,
  ).toBeInstanceOf(Date);
  await service.mark(actor, notificationId, "DISMISS");
  expect((await service.list(actor, new NotificationQueryDto())).items).toEqual(
    [],
  );
});

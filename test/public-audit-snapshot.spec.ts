import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import {
  publicAuditMetadata,
  publicAuditSnapshot,
} from "../src/activity/public-audit-snapshot.js";

it("stores public UUID facts and omits internal keys, loaded relations and newly added private fields", () => {
  const id = randomUUID(),
    projectId = randomUUID(),
    reporteeUserId = randomUUID();
  class TaskRow {
    id = id;
    projectId = projectId;
    reporteeUserId = reporteeUserId;
    title = "Public";
    pkid = 11;
    projectPkid = 12;
    passwordHash = "private";
    newlyAddedPrivateField = "private";
    reportee = {
      id: reporteeUserId,
      email: "private@example.test",
      passwordHash: "private",
    };
  }
  expect(publicAuditSnapshot("TASK", new TaskRow())).toEqual({
    id,
    projectId,
    reporteeUserId,
    title: "Public",
  });
  expect(() => publicAuditSnapshot("TASK", { id, projectId: 12 })).toThrow(
    "PUBLIC_IDENTIFIER_REQUIRED",
  );
});

it("retains old explicit snake-case UUID facts and membership/role state without rewriting history keys", () => {
  const id = randomUUID(),
    user_id = randomUUID(),
    role_id = randomUUID(),
    workspace_id = randomUUID();
  expect(
    publicAuditSnapshot("WORKSPACE_MEMBER", {
      id,
      user_id,
      role_id,
      workspace_id,
      active: false,
      revision: 3,
      pkid: 5,
      user_pkid: 10,
    }),
  ).toEqual({ id, user_id, role_id, workspace_id, active: false, revision: 3 });
  expect(
    publicAuditSnapshot("PROJECT_ROLE", {
      id,
      name: "Reader",
      permissions: ["tasks.read_all"],
      protected: false,
      revision: 1,
      newPrivate: "private",
    }),
  ).toEqual({
    id,
    name: "Reader",
    permissions: ["tasks.read_all"],
    protected: false,
    revision: 1,
  });
});

it("preserves known request/result metadata and rejects entity objects smuggled into scalar metadata slots", () => {
  const dependencyId = randomUUID(),
    runId = randomUUID();
  expect(
    publicAuditMetadata({
      dependencyId,
      runId,
      inputRevision: 2,
      idempotencyKey: "retry-key",
      requestHash: "existing-request-hash",
      reason: "Changed",
      newlyAddedPrivateField: "private",
      pkid: 1,
    }),
  ).toEqual({
    dependencyId,
    runId,
    inputRevision: 2,
    idempotencyKey: "retry-key",
    requestHash: "existing-request-hash",
    reason: "Changed",
  });
  expect(() =>
    publicAuditMetadata({ reason: { pkid: 1, passwordHash: "private" } }),
  ).toThrow("INVALID_PUBLIC_SNAPSHOT");
  expect(
    publicAuditMetadata({
      fields: ["displayName", "passwordHash", "discoveryEnabled"],
    }),
  ).toEqual({ fields: ["displayName", "discoveryEnabled"] });
});

it("keeps deliberate rich-text data and confines unknown resource kinds to public UUID identity", () => {
  const id = randomUUID(),
    description = {
      type: "doc",
      content: [{ type: "text", text: "Public content" }],
    };
  expect(
    publicAuditSnapshot("TASK", { id, description, privateColumn: "secret" }),
  ).toEqual({ id, description });
  expect(
    publicAuditSnapshot("NEW_RESOURCE", {
      id,
      privateColumn: "secret",
      pkid: 2,
    }),
  ).toEqual({ id });
});

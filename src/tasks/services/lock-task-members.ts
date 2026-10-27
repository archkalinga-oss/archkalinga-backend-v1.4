import type { EntityManager } from "typeorm";
import { lockIdentity, lockProject } from "../../database/locks.js";
import { resolveMemberships } from "./create-task.js";

/** Lock people in stable order before the project, matching offboarding and role changes. */
export async function lockTaskMembers(
  manager: EntityManager,
  projectId: string,
  userId: string,
  membershipIds: string[] = [],
  assignedUserIds: string[] = [],
): Promise<void> {
  const resolved = await resolveMemberships(manager, projectId, membershipIds);
  for (const id of [
    ...new Set([userId, ...resolved, ...assignedUserIds]),
  ].sort())
    await lockIdentity(manager, id);
  await lockProject(manager, projectId);
}

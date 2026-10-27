import type { EntityManager } from "typeorm";
import { requireFound } from "../../common/errors/domain-error.js";
import { User } from "../entities/user.entity.js";

/** Resolve a public identity within the caller's transaction; authorization remains explicit at the use case. */
export async function resolveUser(
  manager: EntityManager,
  id: string,
): Promise<User> {
  return requireFound(
    await manager.findOne(User, {
      where: { id },
      select: { id: true, pkid: true },
    }),
  );
}

import { workspaceRead } from "./relation-reads.js";
import type { EntityManager } from "typeorm";
import { requireFound } from "../../common/errors/domain-error.js";
import { Workspace } from "../entities/workspace.entity.js";

export async function resolveWorkspace(
  manager: EntityManager,
  id: string,
): Promise<Workspace> {
  return requireFound(
    await manager.findOne(Workspace, { ...workspaceRead, where: { id } }),
  );
}

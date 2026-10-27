import { projectRead } from "./relation-reads.js";
import type { EntityManager } from "typeorm";
import { requireFound } from "../../common/errors/domain-error.js";
import { Project } from "../entities/project.entity.js";

export async function resolveProject(
  manager: EntityManager,
  id: string,
): Promise<Project> {
  return requireFound(
    await manager.findOne(Project, { ...projectRead, where: { id } }),
  );
}

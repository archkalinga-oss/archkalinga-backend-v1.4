import type { EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { Project } from '../../../projects/entities/project.entity.js';

export async function readProjectScheduleRevision(
  manager: EntityManager,
  projectId: string,
): Promise<number> {
  return requireFound(
    await manager.findOne(Project, {
      where: { id: projectId },
      select: { pkid: true, scheduleInputRevision: true },
    }),
  ).scheduleInputRevision;
}

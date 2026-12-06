import { ILike, In, IsNull, type EntityManager } from 'typeorm';
import type { ProjectViewDto } from '../../dtos/views/task-view.dto.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { checklistEntryResponseRelations } from '../checklists/public-checklist-entry-fields.js';

/** Filter/count in SQL; hydrate public definition fields only for this authorized page. */
export function loadChecklistBoardPage(
  manager: EntityManager,
  projectId: string,
  visibleTaskIds: string[],
  query: ProjectViewDto,
): Promise<[Checklist[], number]> {
  if (!visibleTaskIds.length) return Promise.resolve([[], 0]);
  const search = query.search?.replace(/[\\%_]/g, '\\$&');
  return manager.findAndCount(Checklist, {
    ...checklistEntryResponseRelations,
    where: {
      project: { id: projectId },
      task: { id: In(visibleTaskIds) },
      deletedAt: IsNull(),
      linkedChildTask: IsNull(),
      ...(query.stage ? { effectiveStage: query.stage } : {}),
      ...(query.statusId ? { status: { id: query.statusId } } : {}),
      ...(search ? { title: ILike(`%${search}%`) } : {}),
    },
    order: { rank: 'ASC', id: 'ASC' },
    skip: query.offset,
    take: query.limit,
  });
}

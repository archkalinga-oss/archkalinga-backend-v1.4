import type { EntityManager } from 'typeorm';
import { requireFound } from '../../../common/errors/domain-error.js';
import { Project } from '../../../projects/entities/project.entity.js';
import type {
  AddDependencyDto,
  ScheduleOverrideDto,
} from '../../dtos/scheduling/scheduling.dto.js';
import { ChecklistDependency } from '../../entities/checklist-dependency.entity.js';
import { Checklist } from '../../entities/checklist.entity.js';
import { TaskDependency } from '../../entities/task-dependency.entity.js';
import { Task } from '../../entities/task.entity.js';
import {
  checklistEntryResponseRelations,
  publicChecklistEntryFields,
} from '../../queries/checklists/public-checklist-entry-fields.js';
import type { ScheduleTargetKind } from '../../queries/scheduling/schedule-access.js';
import {
  publicTaskFields,
  taskResponseRelations,
} from '../../queries/tasks/public-task-fields.js';

export async function readScheduleTarget(
  manager: EntityManager,
  projectId: string,
  kind: ScheduleTargetKind,
  id: string,
) {
  if (kind === 'task')
    return publicTaskFields(
      requireFound(
        await manager.findOne(Task, {
          ...taskResponseRelations,
          where: { id, project: { id: projectId } },
        }),
      ),
    );
  return publicChecklistEntryFields(
    requireFound(
      await manager.findOne(Checklist, {
        ...checklistEntryResponseRelations,
        where: { id, project: { id: projectId } },
      }),
    ),
  );
}

export async function saveScheduleTarget(
  manager: EntityManager,
  kind: ScheduleTargetKind,
  id: string,
  scheduleOverrideDto: ScheduleOverrideDto,
) {
  await manager
    .createQueryBuilder()
    .update(kind === 'task' ? Task : Checklist)
    .set({
      durationDays: String(scheduleOverrideDto.durationDays),
      earliestStartDate: scheduleOverrideDto.earliestStartDate ?? null,
      manualStartDate: scheduleOverrideDto.manualStartDate ?? null,
      manualFinishDate: scheduleOverrideDto.manualFinishDate ?? null,
      revision: () => 'revision + 1',
      updatedAt: () => 'CURRENT_TIMESTAMP',
    })
    .where({ id })
    .execute();
}

export async function insertScheduleDependency(
  manager: EntityManager,
  projectId: string,
  kind: ScheduleTargetKind,
  addDependencyDto: AddDependencyDto,
) {
  const project = requireFound(
    await manager.findOne(Project, {
      where: { id: projectId },
      select: { id: true, pkid: true },
    }),
  );
  if (kind === 'task') {
    const edge = new TaskDependency();
    edge.project = project;
    edge.predecessor = requireFound(
      await manager.findOne(Task, {
        where: {
          id: addDependencyDto.predecessorId,
          project: { id: projectId },
        },
        select: { id: true, pkid: true },
      }),
    );
    edge.successor = requireFound(
      await manager.findOne(Task, {
        where: { id: addDependencyDto.successorId, project: { id: projectId } },
        select: { id: true, pkid: true },
      }),
    );
    edge.type = addDependencyDto.type;
    edge.lagDays = String(addDependencyDto.lagDays);
    return manager.save(edge);
  }
  const edge = new ChecklistDependency();
  edge.project = project;
  edge.predecessor = requireFound(
    await manager.findOne(Checklist, {
      where: { id: addDependencyDto.predecessorId, project: { id: projectId } },
      select: { id: true, pkid: true },
    }),
  );
  edge.successor = requireFound(
    await manager.findOne(Checklist, {
      where: { id: addDependencyDto.successorId, project: { id: projectId } },
      select: { id: true, pkid: true },
    }),
  );
  edge.type = addDependencyDto.type;
  edge.lagDays = String(addDependencyDto.lagDays);
  return manager.save(edge);
}

export async function readScheduleDependency(
  manager: EntityManager,
  projectId: string,
  kind: ScheduleTargetKind,
  id: string,
) {
  const row = requireFound(
    await manager.findOne(
      kind === 'task' ? TaskDependency : ChecklistDependency,
      {
        where: { id, project: { id: projectId } },
        relations: { project: true, predecessor: true, successor: true },
        select: {
          project: { pkid: true, id: true },
          predecessor: { pkid: true, id: true },
          successor: { pkid: true, id: true },
        },
      },
    ),
  );
  return {
    id: row.id,
    project_id: requireFound(row.project).id,
    predecessor_id: requireFound(row.predecessor).id,
    successor_id: requireFound(row.successor).id,
    type: row.type,
    lag_days: row.lagDays,
    revision: row.revision,
    updated_at: row.updatedAt,
    created_at: row.createdAt,
  };
}

export async function removeScheduleDependency(
  manager: EntityManager,
  kind: ScheduleTargetKind,
  id: string,
) {
  await manager.delete(kind === 'task' ? TaskDependency : ChecklistDependency, {
    id,
  });
}

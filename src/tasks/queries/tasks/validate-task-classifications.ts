import type { EntityManager } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.js';
import { ProjectLabel } from '../../../projects/entities/project-label.entity.js';
import { ProjectPriority } from '../../../projects/entities/project-priority.entity.js';
import { ProjectSeverity } from '../../../projects/entities/project-severity.entity.js';
import { ProjectTaskType } from '../../../projects/entities/project-task-type.entity.js';
import type { ILegacyTaskCreationInput } from '../../interfaces/legacy-task-creation-input.interface.js';

export async function validateTaskClassifications(
  manager: EntityManager,
  projectId: string,
  input: Pick<
    ILegacyTaskCreationInput,
    'taskTypeId' | 'priorityId' | 'severityId'
  > & {
    labelIds?: string[];
  },
  failure?: 'INVALID_CLASSIFICATION',
): Promise<void> {
  const selections: [
    (
      | typeof ProjectTaskType
      | typeof ProjectPriority
      | typeof ProjectSeverity
      | typeof ProjectLabel
    ),
    string | null | undefined,
  ][] = [
    [ProjectTaskType, input.taskTypeId],
    [ProjectPriority, input.priorityId],
    [ProjectSeverity, input.severityId],
    ...(input.labelIds ?? []).map((id): [typeof ProjectLabel, string] => [
      ProjectLabel,
      id,
    ]),
  ];

  for (const [table, id] of selections) {
    if (!id) continue;

    const found = await manager.findOne(table, {
      select: { pkid: true, id: true },
      where: { id, project: { id: projectId }, active: true },
    });
    if (!found && failure) throw new DomainError(failure, 400);
    requireFound(found);
  }
}

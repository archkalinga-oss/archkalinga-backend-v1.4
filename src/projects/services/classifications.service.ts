import { assertRevision } from '../../common/concurrency/assert-revision.js';
import { projectLabelResponse } from '../queries/public-responses.js';
import { projectLabelRead } from '../queries/relation-reads.js';
import { resolveProject } from '../queries/resolve-project.js';
import { Inject, Injectable } from '@nestjs/common';
import type { EntityTarget } from 'typeorm';
import { Database } from '../../database/database.js';
import { lockIdentity, lockProject } from '../../database/locks.js';
import { DomainError, requireFound } from '../../common/errors/domain-error.js';
import {
  requireProjectAccess,
  hasPermission,
} from '../../tasks/queries/shared/access.js';

import { recordActivityAndQueueDelivery } from '../../activity/record-activity.js';
import { ProjectLabel } from '../entities/project-label.entity.js';
import { ProjectPriority } from '../entities/project-priority.entity.js';
import { ProjectSeverity } from '../entities/project-severity.entity.js';
import { ProjectTaskType } from '../entities/project-task-type.entity.js';
import type {
  DefinitionDto,
  UpdateDefinitionDto,
} from '../dtos/configuration.dto.js';
import type { DefinitionPageDto } from '../../workspaces/dtos/workspace.dto.js';

function classification(kind: string): EntityTarget<ProjectLabel> {
  switch (kind) {
    case 'labels':
      return ProjectLabel;
    case 'priorities':
      return ProjectPriority;
    case 'severities':
      return ProjectSeverity;
    case 'task-types':
      return ProjectTaskType;
    default:
      throw new DomainError('INVALID_CLASSIFICATION_KIND', 400);
  }
}

@Injectable()
export class ClassificationsService {
  constructor(@Inject(Database) private readonly database: Database) {}

  list(
    userId: string,
    projectId: string,
    kind: string,
    query: DefinitionPageDto,
  ) {
    return this.database.transaction(async (manager) => {
      await requireProjectAccess(manager, projectId, userId);
      const project = await resolveProject(manager, projectId);
      return manager
        .createQueryBuilder(classification(kind), 'definition')
        .setFindOptions(projectLabelRead)
        .where('definition.project_pkid=:projectPkid', {
          projectPkid: project.pkid,
        })
        .andWhere(query.search ? 'definition.name ILIKE :search' : 'TRUE', {
          search: `%${query.search ?? ''}%`,
        })
        .orderBy('definition.rank', 'ASC')
        .addOrderBy('definition.id', 'ASC')
        .skip(query.offset)
        .take(query.limit)
        .getMany()
        .then((rows) => rows.map(projectLabelResponse));
    });
  }

  create(
    userId: string,
    projectId: string,
    kind: string,
    input: DefinitionDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, projectId);
      const access = await requireProjectAccess(manager, projectId, userId);
      if (!hasPermission(access.permissions, 'configuration.manage'))
        throw new DomainError('FORBIDDEN', 403);
      const target = classification(kind);
      const result = await manager.save(
        target,
        manager.create(target, {
          project: { pkid: (await resolveProject(manager, projectId)).pkid },
          ...input,
        }),
      );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: userId,
        projectId,
        eventType: 'CLASSIFICATION_CREATED',
        resourceType: kind,
        resourceId: result.id,
        visibility: 'PROJECT',
      });
      return manager
        .findOneOrFail(target, {
          ...projectLabelRead,
          where: { id: result.id },
        })
        .then(projectLabelResponse);
    });
  }

  update(
    userId: string,
    projectId: string,
    kind: string,
    id: string,
    input: UpdateDefinitionDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, projectId);
      const access = await requireProjectAccess(manager, projectId, userId);
      if (!hasPermission(access.permissions, 'configuration.manage'))
        throw new DomainError('FORBIDDEN', 403);
      const target = classification(kind);
      const old = requireFound(
        await manager.findOne(target, {
          ...projectLabelRead,
          where: { id, project: { id: projectId } },
        }),
      );
      assertRevision(old.revision, input.expectedRevision);
      const { expectedRevision, ...changes } = input;
      await manager.update(
        target,
        { id },
        {
          ...changes,
          revision: expectedRevision + 1,
          updatedAt: new Date(),
        },
      );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: userId,
        projectId,
        eventType: 'CLASSIFICATION_UPDATED',
        before: projectLabelResponse(old),
        after: projectLabelResponse(
          await manager.findOneOrFail(target, {
            ...projectLabelRead,
            where: { id },
          }),
        ),
        resourceType: kind,
        resourceId: id,
        visibility: 'PROJECT',
      });
      return manager
        .findOneOrFail(target, { ...projectLabelRead, where: { id } })
        .then(projectLabelResponse);
    });
  }

  remove(
    userId: string,
    projectId: string,
    kind: string,
    id: string,
    revision: number,
  ) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, projectId);
      const access = await requireProjectAccess(manager, projectId, userId);
      if (!hasPermission(access.permissions, 'configuration.manage'))
        throw new DomainError('FORBIDDEN', 403);
      const target = classification(kind);
      const old = requireFound(
        await manager.findOne(target, {
          ...projectLabelRead,
          where: { id, project: { id: projectId } },
        }),
      );
      assertRevision(old.revision, revision);
      await manager.delete(target, { id });
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: userId,
        projectId,
        eventType: 'CLASSIFICATION_DELETED',
        before: projectLabelResponse(old),
        resourceType: kind,
        resourceId: id,
        visibility: 'PROJECT',
      });
      return { id, deleted: true };
    });
  }
}

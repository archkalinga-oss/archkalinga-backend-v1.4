import { assertRevision } from '../../common/concurrency/assert-revision.js';
import { projectStatusResponse } from '../queries/public-responses.js';
import { projectStatusRead } from '../queries/relation-reads.js';
import { resolveProject } from '../queries/resolve-project.js';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database.js';
import { lockIdentity, lockProject } from '../../database/locks.js';
import { DomainError, requireFound } from '../../common/errors/domain-error.js';
import {
  requireProjectAccess,
  hasPermission,
} from '../../tasks/queries/shared/access.js';

import { recordActivityAndQueueDelivery } from '../../activity/record-activity.js';
import { ProjectStatus } from '../entities/project-status.entity.js';
import type { StatusDto } from '../dtos/configuration.dto.js';

@Injectable()
export class StatusesService {
  constructor(@Inject(Database) private readonly database: Database) {}

  configure(
    userId: string,
    projectId: string,
    input: StatusDto,
    id?: string,
    revision?: number,
  ) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, projectId);
      const access = await requireProjectAccess(manager, projectId, userId);
      if (!hasPermission(access.permissions, 'configuration.manage'))
        throw new DomainError('FORBIDDEN', 403);
      let result: ProjectStatus;
      if (id) {
        const old = requireFound(
          await manager.findOne(ProjectStatus, {
            ...projectStatusRead,
            where: { id, project: { id: projectId } },
          }),
        );
        if (revision === undefined)
          throw new DomainError('EXPECTED_REVISION_REQUIRED', 400);
        assertRevision(old.revision, revision);
        if (old.canonical && input.stage && input.stage !== old.stage)
          throw new DomainError('PROTECTED_STATUS');
        await manager.update(
          ProjectStatus,
          { id: id },
          {
            ...input,
            revision: old.revision + 1,
            updatedAt: new Date(),
          },
        );
        result = await manager.findOneOrFail(ProjectStatus, {
          ...projectStatusRead,
          where: { id },
        });
      } else
        result = await manager.save(
          ProjectStatus,
          manager.create(ProjectStatus, {
            project: { pkid: (await resolveProject(manager, projectId)).pkid },
            ...input,
            stage: input.stage ?? 'IN_PROGRESS',
            canonical: false,
          }),
        );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: userId,
        projectId,
        eventType: 'STATUS_CONFIGURED',
        resourceType: 'STATUS',
        resourceId: result.id,
        visibility: 'PROJECT',
      });
      return manager
        .findOneOrFail(ProjectStatus, {
          ...projectStatusRead,
          where: { id: result.id },
        })
        .then(projectStatusResponse);
    });
  }

  remove(userId: string, projectId: string, id: string, revision: number) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, projectId);
      const access = await requireProjectAccess(manager, projectId, userId);
      if (!hasPermission(access.permissions, 'configuration.manage'))
        throw new DomainError('FORBIDDEN', 403);
      const old = requireFound(
        await manager.findOne(ProjectStatus, {
          ...projectStatusRead,
          where: { id, project: { id: projectId } },
        }),
      );
      if (old.canonical) throw new DomainError('PROTECTED_STATUS');
      assertRevision(old.revision, revision);
      await manager.delete(ProjectStatus, { id });
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: userId,
        projectId,
        eventType: 'STATUS_DELETED',
        before: projectStatusResponse(old),
        resourceType: 'STATUS',
        resourceId: id,
        visibility: 'PROJECT',
      });
      return { id, deleted: true };
    });
  }
}

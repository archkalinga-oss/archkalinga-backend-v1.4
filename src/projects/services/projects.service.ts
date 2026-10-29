import { projectResponse } from '../queries/public-responses.js';
import { projectMembershipResponse } from '../queries/public-responses.js';
import { projectStatusResponse } from '../queries/public-responses.js';
import { projectRoleResponse } from '../queries/public-responses.js';
import { projectRead } from '../queries/relation-reads.js';
import { projectMembershipRead } from '../queries/relation-reads.js';
import { projectStatusRead } from '../queries/relation-reads.js';
import { projectRoleRead } from '../queries/relation-reads.js';
import { resolveUser } from '../../users/queries/resolve-user.js';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database.js';
import { lockIdentity, lockProject } from '../../database/locks.js';
import { recordActivityAndQueueDelivery } from '../../activity/record-activity.js';
import { assertRevision } from '../../request-retries/saved-request-results.js';
import { DomainError, requireFound } from '../../common/errors/domain-error.js';
import { workspaceAccess } from '../../workspaces/queries/access.js';
import {
  requireProjectAccess,
  hasPermission,
} from '../../tasks/queries/access.js';
import { Project } from '../entities/project.entity.js';
import { ProjectRole } from '../entities/project-role.entity.js';
import { ProjectMembership } from '../entities/project-membership.entity.js';
import { ProjectStatus } from '../entities/project-status.entity.js';
import { ProjectCalendar } from '../../scheduling/entities/project-calendar.entity.js';
import type {
  CreateProjectDto,
  UpdateProjectDto,
} from '../dtos/project.dto.js';
import type { PageDto } from '../../workspaces/dtos/workspace.dto.js';

@Injectable()
export class ProjectsService {
  constructor(@Inject(Database) private readonly database: Database) {}

  create(userId: string, workspaceId: string, input: CreateProjectDto) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      const { workspace } = await workspaceAccess(
        manager,
        workspaceId,
        userId,
        'projects.create',
      );
      const user = await resolveUser(manager, userId);
      const project = await manager.save(
        Project,
        manager.create(Project, {
          workspace: { pkid: workspace.pkid },
          createdBy: user,
          name: input.name,
          description: input.description,
          plannedStartDate: input.plannedStartDate,
          requiredFinishDate: input.requiredFinishDate,
        }),
      );
      const owner = await manager.save(
        ProjectRole,
        manager.create(ProjectRole, {
          project: { pkid: project.pkid },
          name: 'Owner',
          permissions: ['*'],
          protected: true,
        }),
      );
      await manager.insert(ProjectRole, {
        project: { pkid: project.pkid },
        name: 'Member',
        permissions: ['tasks.create'],
        protected: true,
      });
      await manager.insert(ProjectMembership, {
        project: { pkid: project.pkid },
        user: { pkid: user.pkid },
        role: { pkid: owner.pkid },
      });
      await manager.insert(
        ProjectStatus,
        ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'].map((stage, rank) => ({
          project: { pkid: project.pkid },
          name: stage,
          stage,
          canonical: true,
          rank,
        })),
      );
      await manager.insert(ProjectCalendar, {
        project: { pkid: project.pkid },
        timezone: input.timezone,
      });
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: userId,
        workspaceId,
        projectId: project.id,
        eventType: 'PROJECT_CREATED',
        resourceType: 'PROJECT',
        resourceId: project.id,
        visibility: 'PROJECT',
      });
      return manager
        .findOneOrFail(Project, {
          ...projectRead,
          where: { id: project.id },
        })
        .then(projectResponse);
    });
  }

  list(userId: string, workspaceId: string, query: PageDto) {
    return this.database.transaction(async (manager) => {
      const { workspace } = await workspaceAccess(manager, workspaceId, userId);
      const user = await resolveUser(manager, userId);
      return manager
        .createQueryBuilder(Project, 'project')
        .setFindOptions(projectRead)
        .innerJoin(
          ProjectMembership,
          'membership',
          'membership.project_pkid=project.pkid AND membership.user_pkid=:userPkid AND membership.active=true',
          { userPkid: user.pkid },
        )
        .where(
          'project.workspace_pkid=:workspacePkid AND project.archivedAt IS NULL',
          { workspacePkid: workspace.pkid },
        )
        .andWhere(query.search ? 'project.name ILIKE :search' : 'TRUE', {
          search: `%${query.search ?? ''}%`,
        })
        .orderBy(`project.${query.sort}`, query.direction)
        .addOrderBy('project.id', 'ASC')
        .skip(query.offset)
        .take(query.limit)
        .getMany()
        .then((rows) =>
          rows.map((project) => ({ project: projectResponse(project) })),
        );
    });
  }

  detail(userId: string, id: string) {
    return this.database.transaction(async (manager) => {
      const access = await requireProjectAccess(manager, id, userId);
      const project = await manager.findOneOrFail(Project, {
        ...projectRead,
        where: { id },
      });
      const membership = await manager.findOneOrFail(ProjectMembership, {
        ...projectMembershipRead,
        where: { project: { id: id }, user: { id: userId }, active: true },
      });
      return {
        ...projectResponse(project),
        membership: projectMembershipResponse(membership),
        permissions: access.permissions,
        statuses: await manager
          .find(ProjectStatus, {
            ...projectStatusRead,
            where: { project: { id: id } },
            order: { rank: 'ASC' },
          })
          .then((rows) => rows.map(projectStatusResponse)),
        roles: await manager
          .find(ProjectRole, {
            ...projectRoleRead,
            where: { project: { id: id } },
          })
          .then((rows) => rows.map(projectRoleResponse)),
      };
    });
  }

  update(userId: string, id: string, input: UpdateProjectDto) {
    return this.database.transaction(async (manager) => {
      await lockIdentity(manager, userId);
      await lockProject(manager, id);
      const project = requireFound(
        await manager.findOne(Project, { ...projectRead, where: { id } }),
      );
      await workspaceAccess(
        manager,
        requireFound(project.workspace).id,
        userId,
      );
      const membership = requireFound(
        await manager.findOne(ProjectMembership, {
          ...projectMembershipRead,
          where: { project: { id: id }, user: { id: userId }, active: true },
        }),
      );
      const role = requireFound(
        await manager.findOne(ProjectRole, {
          ...projectRoleRead,
          where: { id: requireFound(membership.role).id, project: { id: id } },
        }),
      );
      if (!hasPermission(role.permissions, 'projects.manage'))
        throw new DomainError('FORBIDDEN', 403);
      if (
        project.archivedAt &&
        (input.archived !== false ||
          input.name !== undefined ||
          input.description !== undefined)
      )
        throw new DomainError('RESTORE_WITHOUT_OTHER_EDITS');
      assertRevision(project.revision, input.expectedRevision);
      await manager.update(
        Project,
        { id: id },
        {
          name: input.name,
          description: input.description,
          archivedAt:
            input.archived === undefined
              ? undefined
              : input.archived
                ? new Date()
                : null,
          revision: project.revision + 1,
          updatedAt: new Date(),
        },
      );
      await recordActivityAndQueueDelivery(manager, {
        actorUserId: userId,
        workspaceId: requireFound(project.workspace).id,
        projectId: id,
        eventType: 'PROJECT_UPDATED',
        before: projectResponse(project),
        after: projectResponse(
          await manager.findOneOrFail(Project, {
            ...projectRead,
            where: { id },
          }),
        ),
        resourceType: 'PROJECT',
        resourceId: id,
        visibility: 'PROJECT',
      });
      return manager
        .findOneOrFail(Project, { ...projectRead, where: { id } })
        .then(projectResponse);
    });
  }
}

import { Project } from '../src/projects/entities/project.entity.js';
import { Workspace } from '../src/workspaces/entities/workspace.entity.js';
import { workspaceRoleRead } from '../src/workspaces/queries/relation-reads.js';
import { workspaceMemberRead } from '../src/workspaces/queries/relation-reads.js';
import { projectRoleRead } from '../src/projects/queries/relation-reads.js';
import { projectStatusRead } from '../src/projects/queries/relation-reads.js';
import { projectMembershipRead } from '../src/projects/queries/relation-reads.js';
import { requireFound } from '../src/common/errors/domain-error.js';
import {
  addProjectMember,
  addWorkspaceMember,
} from './support/membership-fixtures.js';
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { isolatedDatabase } from './support/isolated-database.js';
import { Database } from '../src/database/database.js';
import { WorkspacesService } from '../src/workspaces/services/workspaces.service.js';
import { WorkspaceInvitationsService } from '../src/workspaces/services/invitations.service.js';
import {
  WorkspaceMembersService,
  WorkspaceRolesService,
} from '../src/workspaces/services/members.service.js';
import { ProjectsService } from '../src/projects/services/projects.service.js';
import { User } from '../src/users/entities/user.entity.js';
import { WorkspaceMember } from '../src/workspaces/entities/workspace-member.entity.js';
import { WorkspaceRole } from '../src/workspaces/entities/workspace-role.entity.js';
import { ProjectRole } from '../src/projects/entities/project-role.entity.js';
import { ProjectMembership } from '../src/projects/entities/project-membership.entity.js';
import { ProjectStatus } from '../src/projects/entities/project-status.entity.js';
import { ProjectCalendar } from '../src/tasks/entities/project-calendar.entity.js';
import { BackgroundJob } from '../src/common/background-jobs/entities/background-job.entity.js';
import { decryptDeliverySecret } from '../src/users/services/token-crypto.js';
import { readEnvironment } from '../src/configuration/environment.js';
import { PageDto } from '../src/workspaces/dtos/workspace.dto.js';

let isolated: Awaited<ReturnType<typeof isolatedDatabase>>;

let workspaces: WorkspacesService;

let invitations: WorkspaceInvitationsService;

let members: WorkspaceMembersService;

let roles: WorkspaceRolesService;

let projects: ProjectsService;

const owner = randomUUID();

const recipient = randomUUID();

const outsider = randomUUID();

process.env.SECRET_KEY = 'isolated-test-secret-must-be-at-least-thirty-two';

process.env.NODE_ENV = 'test';

beforeAll(async () => {
  isolated = await isolatedDatabase();
  const db = new Database();
  Object.defineProperty(db, 'dataSource', { value: isolated.source });
  workspaces = new WorkspacesService(db);
  invitations = new WorkspaceInvitationsService(db);
  members = new WorkspaceMembersService(db);
  roles = new WorkspaceRolesService(db);
  projects = new ProjectsService(db);
  for (const [id, email] of [
    [owner, 'owner@example.test'],
    [recipient, 'recipient@example.test'],
    [outsider, 'outsider@example.test'],
  ])
    await isolated.source.manager.insert(User, {
      id,
      email,
      displayName: 'Test',
      passwordHash: 'not-used',
      emailVerifiedAt: new Date(),
    });
});

afterAll(async () => {
  if (isolated) await isolated.close();
});

async function inviteToken(invitationId: string) {
  const rows = await isolated.source.manager.find(BackgroundJob, {
    where: { eventType: 'EMAIL_WORKSPACE_INVITATION' },
  });
  for (const row of rows) {
    const p = row.payload;
    if (
      p &&
      typeof p === 'object' &&
      !Array.isArray(p) &&
      p.invitationId === invitationId &&
      typeof p.encryptedToken === 'string'
    )
      return decryptDeliverySecret(
        p.encryptedToken,
        readEnvironment().jwtSecret,
      );
  }
  throw new Error('Missing invitation delivery');
}

it('creates required workspace/project defaults atomically and denies outsiders', async () => {
  const workspace = await workspaces.create(owner, {
    name: 'Default foundation',
  });
  expect(
    await isolated.source.manager.countBy(WorkspaceRole, {
      workspace: { id: workspace.id },
    }),
  ).toBe(2);
  expect(
    await isolated.source.manager.countBy(WorkspaceMember, {
      workspace: { id: workspace.id },
    }),
  ).toBe(1);
  const project = await projects.create(owner, workspace.id, {
    name: 'Project',
    timezone: 'UTC',
  });
  expect(
    await isolated.source.manager.countBy(ProjectRole, {
      project: { id: project.id },
    }),
  ).toBe(2);
  expect(
    await isolated.source.manager.countBy(ProjectMembership, {
      project: { id: project.id },
    }),
  ).toBe(1);
  expect(
    await isolated.source.manager.countBy(ProjectStatus, {
      project: { id: project.id },
      canonical: true,
    }),
  ).toBe(4);
  expect(
    await isolated.source.manager.countBy(ProjectCalendar, {
      project: { id: project.id },
    }),
  ).toBe(1);
  await expect(workspaces.detail(outsider, workspace.id)).rejects.toMatchObject(
    { code: 'NOT_FOUND' },
  );
  await expect(projects.detail(outsider, project.id)).rejects.toMatchObject({
    code: 'NOT_FOUND',
  });
});

it('only intended recipient accepts once; repeated acceptance cannot revive a later revoked membership', async () => {
  const workspace = await workspaces.create(owner, {
    name: 'Invitation foundation',
  });
  const role = await isolated.source.manager.findOneOrFail(WorkspaceRole, {
    ...workspaceRoleRead,
    where: { workspace: { id: workspace.id }, name: 'Member' },
  });
  const invite = await invitations.create(owner, workspace.id, {
    email: 'recipient@example.test',
    roleId: role.id,
  });
  const token = await inviteToken(invite.id);
  await expect(invitations.decide(outsider, token, true)).rejects.toMatchObject(
    { code: 'INVITE_RECIPIENT_MISMATCH' },
  );
  const decisions = await Promise.all([
    invitations.decide(recipient, token, true),
    invitations.decide(recipient, token, true),
  ]);
  expect(decisions.every((r) => r.status === 'ACCEPTED')).toBe(true);
  expect(
    await isolated.source.manager.countBy(WorkspaceMember, {
      workspace: { id: workspace.id },
      user: { id: recipient },
    }),
  ).toBe(1);
  const membership = await isolated.source.manager.findOneOrFail(
    WorkspaceMember,
    {
      ...workspaceMemberRead,
      where: { workspace: { id: workspace.id }, user: { id: recipient } },
    },
  );
  await members.change(owner, workspace.id, recipient, {
    expectedRevision: membership.revision,
    active: false,
  });
  await invitations.decide(recipient, token, true);
  expect(
    (
      await isolated.source.manager.findOneOrFail(WorkspaceMember, {
        ...workspaceMemberRead,
        where: { workspace: { id: workspace.id }, user: { id: recipient } },
      })
    ).active,
  ).toBe(false);
  await expect(
    workspaces.detail(recipient, workspace.id),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
});

it('role edits take effect on subsequent permission checks and revoked invitations cannot grant', async () => {
  const workspace = await workspaces.create(owner, { name: 'Role foundation' });
  const role = await roles.create(owner, workspace.id, {
    name: 'Inviter',
    permissions: ['members.manage'],
  });
  await addWorkspaceMember(
    isolated.source.manager,
    workspace.id,
    recipient,
    role.id,
  );
  await expect(
    members.list(recipient, workspace.id, new PageDto()),
  ).resolves.toHaveLength(2);
  await roles.update(owner, workspace.id, role.id, {
    name: 'Reader',
    permissions: [],
    expectedRevision: role.revision,
  });
  await expect(
    members.list(recipient, workspace.id, new PageDto()),
  ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  const invite = await invitations.create(owner, workspace.id, {
    email: 'outsider@example.test',
    roleId: role.id,
  });
  const token = await inviteToken(invite.id);
  await invitations.revoke(owner, workspace.id, invite.id);
  await expect(invitations.decide(outsider, token, true)).rejects.toMatchObject(
    { code: 'INVITE_UNAVAILABLE' },
  );
});

it('classification/status management enforces current role and protects canonical workflow', async () => {
  const workspace = await workspaces.create(owner, {
    name: 'Configuration permission',
  });
  const project = await projects.create(owner, workspace.id, {
    name: 'Configuration project',
    timezone: 'UTC',
  });
  const db = new Database();
  Object.defineProperty(db, 'dataSource', { value: isolated.source });
  const { ClassificationsService } =
    await import('../src/projects/services/classifications.service.js');
  const { StatusesService } =
    await import('../src/projects/services/statuses.service.js');
  const config = new ClassificationsService(db);
  const statuses = new StatusesService(db);
  const memberRole = await isolated.source.manager.findOneOrFail(
    WorkspaceRole,
    {
      ...workspaceRoleRead,
      where: { workspace: { id: workspace.id }, name: 'Member' },
    },
  );
  await addWorkspaceMember(
    isolated.source.manager,
    workspace.id,
    recipient,
    memberRole.id,
  );
  const projectMember = await isolated.source.manager.findOneOrFail(
    ProjectRole,
    {
      ...projectRoleRead,
      where: { project: { id: project.id }, name: 'Member' },
    },
  );
  await addProjectMember(
    isolated.source.manager,
    project.id,
    recipient,
    projectMember.id,
  );
  await expect(
    config.create(recipient, project.id, 'labels', { name: 'Forbidden' }),
  ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  await expect(
    statuses.configure(recipient, project.id, { name: 'Forbidden' }),
  ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  const label = await config.create(owner, project.id, 'labels', {
    name: 'Priority area',
  });
  await expect(
    config.update(owner, project.id, 'labels', label.id, {
      expectedRevision: 999,
      name: 'Stale',
    }),
  ).rejects.toMatchObject({ code: 'STALE_REVISION' });
  const canonical = await isolated.source.manager.findOneOrFail(ProjectStatus, {
    ...projectStatusRead,
    where: { project: { id: project.id }, stage: 'DONE' },
  });
  await expect(
    statuses.remove(owner, project.id, canonical.id, canonical.revision),
  ).rejects.toMatchObject({ code: 'PROTECTED_STATUS' });
  await expect(
    statuses.configure(
      owner,
      project.id,
      { name: 'Done', stage: 'TODO' },
      canonical.id,
      canonical.revision,
    ),
  ).rejects.toMatchObject({ code: 'PROTECTED_STATUS' });
  const custom = await statuses.configure(owner, project.id, {
    name: 'Awaiting input',
    stage: 'IN_PROGRESS',
  });
  expect(custom.canonical).toBe(false);
  await statuses.remove(owner, project.id, custom.id, custom.revision);
});

it('ownership handover retries once and transaction failure rolls both grants back', async () => {
  const workspace = await workspaces.create(owner, {
    name: 'Ownership foundation',
  });
  const role = await isolated.source.manager.findOneOrFail(WorkspaceRole, {
    ...workspaceRoleRead,
    where: { workspace: { id: workspace.id }, name: 'Member' },
  });
  await addWorkspaceMember(
    isolated.source.manager,
    workspace.id,
    recipient,
    role.id,
  );
  const { UserSession } =
    await import('../src/users/entities/user-session.entity.js');
  const sessionId = randomUUID();
  await isolated.source.manager.insert(UserSession, {
    id: sessionId,
    user: {
      pkid: (await isolated.source.manager.findOneByOrFail(User, { id: owner }))
        .pkid,
    },
    refreshTokenHash: 'fixture-hash',
    expiresAt: new Date(Date.now() + 60000),
    reauthenticatedAt: new Date(),
  });
  const db = new Database();
  Object.defineProperty(db, 'dataSource', { value: isolated.source });
  const { WorkspaceOwnershipService } =
    await import('../src/workspaces/services/ownership.service.js');
  const ownership = new WorkspaceOwnershipService(db);
  const current = await isolated.source.manager.findOneOrFail(WorkspaceMember, {
    ...workspaceMemberRead,
    where: { workspace: { id: workspace.id }, user: { id: owner } },
  });
  const next = await isolated.source.manager.findOneOrFail(WorkspaceMember, {
    ...workspaceMemberRead,
    where: { workspace: { id: workspace.id }, user: { id: recipient } },
  });
  const input = {
    successorUserId: recipient,
    expectedRevision: current.revision,
    successorExpectedRevision: next.revision,
    idempotencyKey: 'ownership-replay',
  };
  await ownership.transfer({ userId: owner, sessionId }, workspace.id, input);
  await ownership.transfer({ userId: owner, sessionId }, workspace.id, input);
  expect(
    (
      await isolated.source.manager.findOneOrFail(WorkspaceMember, {
        ...workspaceMemberRead,
        where: { id: next.id },
      })
    ).revision,
  ).toBe(next.revision + 1);
  const rollbackWorkspace = await workspaces.create(owner, {
    name: 'Rollback ownership',
  });
  const rollbackRole = await isolated.source.manager.findOneOrFail(
    WorkspaceRole,
    {
      ...workspaceRoleRead,
      where: { workspace: { id: rollbackWorkspace.id }, name: 'Member' },
    },
  );
  await addWorkspaceMember(
    isolated.source.manager,
    rollbackWorkspace.id,
    recipient,
    rollbackRole.id,
  );
  const before = await isolated.source.manager.find(WorkspaceMember, {
    ...workspaceMemberRead,
    where: { workspace: { id: rollbackWorkspace.id } },
  });
  await isolated.source.query(
    "create function reject_handover_event() returns trigger language plpgsql as $$ begin if NEW.event_type='WORKSPACE_OWNERSHIP_TRANSFERRED' then raise exception 'test rejection'; end if; return NEW; end $$",
  );
  await isolated.source.query(
    'create trigger reject_handover_event before insert on event_deliveries for each row execute function reject_handover_event()',
  );
  try {
    await expect(
      ownership.transfer({ userId: owner, sessionId }, rollbackWorkspace.id, {
        ...input,
        idempotencyKey: 'rollback-handover',
      }),
    ).rejects.toThrow('test rejection');
    expect(
      await isolated.source.manager.find(WorkspaceMember, {
        ...workspaceMemberRead,
        where: { workspace: { id: rollbackWorkspace.id } },
      }),
    ).toEqual(before);
  } finally {
    await isolated.source.query(
      'drop trigger reject_handover_event on event_deliveries',
    );
    await isolated.source.query('drop function reject_handover_event()');
  }
});

it('resolves public UUIDs into numeric relations while preserving scoped grants and rollback', async () => {
  const workspace = await workspaces.create(owner, {
    name: 'Numeric relationship fixture',
  });
  const project = await projects.create(owner, workspace.id, {
    name: 'Numeric project',
    timezone: 'UTC',
  });
  const rows: unknown = await isolated.source.query(
    'select p.id as project_id,p.workspace_pkid,p.created_by_user_pkid,w.id as workspace_id,u.id as user_id from projects p join workspaces w on w.pkid=p.workspace_pkid join users u on u.pkid=p.created_by_user_pkid where p.id=$1',
    [project.id],
  );
  expect(rows).toEqual([
    {
      project_id: project.id,
      workspace_pkid: (
        await isolated.source.manager.findOneByOrFail(Workspace, {
          id: workspace.id,
        })
      ).pkid,
      created_by_user_pkid: expect.any(Number),
      workspace_id: workspace.id,
      user_id: owner,
    },
  ]);
  const membership = await isolated.source.manager.findOneOrFail(
    ProjectMembership,
    {
      ...projectMembershipRead,
      where: { project: { id: project.id }, user: { id: owner } },
    },
  );
  expect(requireFound(membership.project).id).toBe(project.id);
  expect(requireFound(membership.user).id).toBe(owner);
  expect(requireFound(membership.project).pkid).toBe(
    (await isolated.source.manager.findOneByOrFail(Project, { id: project.id }))
      .pkid,
  );
  expect(Number.isInteger(requireFound(membership.user).pkid)).toBe(true);
  const other = await workspaces.create(owner, { name: 'Different tenant' });
  const foreignRole = await roles.create(owner, other.id, {
    name: 'Foreign scoped role',
    permissions: [],
  });
  const before = await isolated.source.query(
    'select id from workspace_invites',
  );
  await expect(
    invitations.create(owner, workspace.id, {
      email: 'outsider@example.test',
      roleId: foreignRole.id,
    }),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  expect(
    await isolated.source.query('select id from workspace_invites'),
  ).toEqual(before);
  const rolledBackUser = randomUUID();
  await expect(
    isolated.source.transaction(async (manager) => {
      await manager.insert(User, {
        id: rolledBackUser,
        email: `${rolledBackUser}@example.test`,
        displayName: 'Rollback identity',
        passwordHash: 'fixture',
      });
      const user = await manager.findOneByOrFail(User, { id: rolledBackUser });
      await manager.insert(WorkspaceMember, {
        workspace: {
          pkid: (
            await isolated.source.manager.findOneByOrFail(Workspace, {
              id: workspace.id,
            })
          ).pkid,
        },
        user: { pkid: user.pkid },
        role: {
          pkid: (
            await isolated.source.manager.findOneByOrFail(WorkspaceRole, {
              id: foreignRole.id,
            })
          ).pkid,
        },
      });
    }),
  ).rejects.toMatchObject({ code: '23503' });
  expect(
    await isolated.source.manager.findOneBy(User, { id: rolledBackUser }),
  ).toBeNull();
});

import { Workspace } from '../src/workspaces/entities/workspace.entity.js';
import { workspaceRoleRead } from '../src/workspaces/queries/relation-reads.js';
import { projectRoleRead } from '../src/projects/queries/relation-reads.js';
import { projectMembershipRead } from '../src/projects/queries/relation-reads.js';
import { userSessionRead } from '../src/users/queries/relation-reads.js';
import { workspaceMemberRead } from '../src/workspaces/queries/relation-reads.js';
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
import { AdminService } from '../src/users/services/admin.service.js';
import { ProfileService } from '../src/users/services/profile.service.js';
import { WorkspacesService } from '../src/workspaces/services/workspaces.service.js';
import { ProjectsService } from '../src/projects/services/projects.service.js';
import { WorkspaceOwnershipService } from '../src/workspaces/services/ownership.service.js';
import { ProjectOwnershipService } from '../src/projects/services/ownership.service.js';
import { User } from '../src/users/entities/user.entity.js';
import { UserSession } from '../src/users/entities/user-session.entity.js';
import { WorkspaceRole } from '../src/workspaces/entities/workspace-role.entity.js';
import { WorkspaceMember } from '../src/workspaces/entities/workspace-member.entity.js';
import { ProjectRole } from '../src/projects/entities/project-role.entity.js';
import { ProjectMembership } from '../src/projects/entities/project-membership.entity.js';
import { Project } from '../src/projects/entities/project.entity.js';
import { Task } from '../src/tasks/entities/task.entity.js';
import type { ActorContext } from '../src/users/interfaces/actor-context.js';

let isolated: Awaited<ReturnType<typeof isolatedDatabase>>;

let db: Database;

let admin: AdminService;

let profiles: ProfileService;

let workspaces: WorkspacesService;

let projects: ProjectsService;

let workspaceOwnership: WorkspaceOwnershipService;

let projectOwnership: ProjectOwnershipService;

const platformAdministrator = randomUUID();

let administrator: ActorContext;

process.env.NODE_ENV = 'test';

process.env.SECRET_KEY = 'isolated-administration-test-secret-over-thirty-two';

beforeAll(async () => {
  isolated = await isolatedDatabase();
  db = new Database();
  Object.defineProperty(db, 'dataSource', { value: isolated.source });
  admin = new AdminService(db);
  profiles = new ProfileService(db);
  workspaces = new WorkspacesService(db);
  projects = new ProjectsService(db);
  workspaceOwnership = new WorkspaceOwnershipService(db);
  projectOwnership = new ProjectOwnershipService(db);
  administrator = await person(platformAdministrator, 'Platform administrator');
  process.env.PLATFORM_ADMIN_USER_IDS = platformAdministrator;
});

afterAll(async () => {
  delete process.env.PLATFORM_ADMIN_USER_IDS;
  await isolated?.close();
});

async function person(
  id = randomUUID(),
  name = 'Person',
  discoverable = false,
): Promise<ActorContext> {
  await isolated.source.manager.insert(User, {
    id,
    email: `${id}@example.test`,
    displayName: name,
    passwordHash: 'unused',
    emailVerifiedAt: new Date(),
    discoveryEnabled: discoverable,
  });
  const sessionId = randomUUID();
  await isolated.source.manager.insert(UserSession, {
    id: sessionId,
    user: {
      pkid: (await isolated.source.manager.findOneByOrFail(User, { id })).pkid,
    },
    refreshTokenHash: randomUUID(),
    expiresAt: new Date(Date.now() + 3600000),
    reauthenticatedAt: new Date(),
  });
  return { userId: id, sessionId };
}

async function foundation(owner: ActorContext, peers: ActorContext[] = []) {
  const workspace = await workspaces.create(owner.userId, {
    name: 'Acceptance workspace',
    discoveryEnabled: true,
  });
  const project = await projects.create(owner.userId, workspace.id, {
    name: 'Acceptance project',
    timezone: 'UTC',
  });
  const wr = await isolated.source.manager.findOneOrFail(WorkspaceRole, {
    ...workspaceRoleRead,
    where: { workspace: { id: workspace.id }, name: 'Member' },
  });
  const pr = await isolated.source.manager.findOneOrFail(ProjectRole, {
    ...projectRoleRead,
    where: { project: { id: project.id }, name: 'Member' },
  });
  for (const peer of peers) {
    await addWorkspaceMember(
      isolated.source.manager,
      workspace.id,
      peer.userId,
      wr.id,
    );
    await addProjectMember(
      isolated.source.manager,
      project.id,
      peer.userId,
      pr.id,
    );
  }
  return { workspace, project };
}

async function transferInput(
  projectId: string,
  actor: ActorContext,
  successor: ActorContext,
  key = randomUUID(),
) {
  const current = await isolated.source.manager.findOneOrFail(
    ProjectMembership,
    {
      ...projectMembershipRead,
      where: { project: { id: projectId }, user: { id: actor.userId } },
    },
  );
  const next = await isolated.source.manager.findOneOrFail(ProjectMembership, {
    ...projectMembershipRead,
    where: { project: { id: projectId }, user: { id: successor.userId } },
  });
  return {
    successorUserId: successor.userId,
    expectedRevision: current.revision,
    successorExpectedRevision: next.revision,
    idempotencyKey: key,
  };
}

it('restricts administrator operations to the configured account and requires current recent authentication', async () => {
  const ordinary = await person();
  const target = await person();
  await expect(async () => admin.list(ordinary, 0, 10)).rejects.toMatchObject({
    code: 'PLATFORM_ADMIN_REQUIRED',
  });
  await expect(async () =>
    admin.setDisabled(ordinary, target.userId, true),
  ).rejects.toMatchObject({ code: 'PLATFORM_ADMIN_REQUIRED' });
  await expect(async () =>
    admin.setDisabled(administrator, administrator.userId, true),
  ).rejects.toMatchObject({ code: 'ADMIN_SELF_DISABLE_FORBIDDEN' });
  await isolated.source.manager.update(
    UserSession,
    { id: administrator.sessionId },
    {
      reauthenticatedAt: new Date(Date.now() - 3600000),
    },
  );
  await expect(
    admin.setDisabled(administrator, target.userId, true),
  ).rejects.toMatchObject({ code: 'REAUTHENTICATION_REQUIRED' });
  await isolated.source.manager.update(
    UserSession,
    { id: administrator.sessionId },
    {
      reauthenticatedAt: new Date(),
    },
  );
  await admin.setDisabled(administrator, target.userId, true);
  const user = await isolated.source.manager.findOneByOrFail(User, {
    id: target.userId,
  });
  expect(user.disabledAt).toBeInstanceOf(Date);
  expect(user.tokenGeneration).toBe(1);
  expect(
    (
      await isolated.source.manager.findOneOrFail(UserSession, {
        ...userSessionRead,
        where: { id: target.sessionId },
      })
    ).revokedAt,
  ).toBeInstanceOf(Date);
  const listed = await admin.list(administrator, 0, 100);
  expect(
    listed.every(
      (row) =>
        row.passwordHash === undefined &&
        row.verificationTokenHash === undefined,
    ),
  ).toBe(true);
  expect(JSON.stringify(listed)).not.toContain('passwordHash');
  expect(JSON.stringify(listed)).not.toContain('verificationTokenHash');
  await isolated.source.manager.update(
    UserSession,
    { id: administrator.sessionId },
    {
      revokedAt: new Date(),
    },
  );
  await expect(
    admin.preflight(administrator, target.userId, 0, 10),
  ).rejects.toMatchObject({ code: 'SESSION_REVOKED' });
  await isolated.source.manager.update(
    UserSession,
    { id: administrator.sessionId },
    {
      revokedAt: null,
    },
  );
});

it('preflight exposes only actionable ownership identifiers and blocks disabling unresolved reportees/owners', async () => {
  const owner = await person();
  const successor = await person();
  const { workspace, project } = await foundation(owner, [successor]);
  const taskId = randomUUID();
  await isolated.source.query(
    'insert into tasks(id,project_pkid,reportee_user_pkid,created_by_user_pkid,title,description) select $1,p.pkid,u.pkid,u.pkid,$4,$5::jsonb from projects p cross join users u where p.id=$2 and u.id=$3',
    [
      taskId,
      project.id,
      owner.userId,
      'Private task title',
      JSON.stringify('Private narrative'),
    ],
  );
  const task = await isolated.source.manager
    .createQueryBuilder(Task, 'task')
    .where('task.id=:taskId', { taskId })
    .getOneOrFail();
  const preflight = await admin.preflight(administrator, owner.userId, 0, 1);
  expect(preflight.reporteeDuties).toEqual([
    {
      taskId: task.id,
      projectId: project.id,
      revision: 1,
      nextAction: 'REASSIGN_REPORTEE',
    },
  ]);
  expect(preflight.workspaces[0]?.nextAction).toBe('TRANSFER_OWNERSHIP');
  expect(preflight.projects[0]?.nextAction).toBe('TRANSFER_OWNERSHIP');
  expect(JSON.stringify(preflight)).not.toContain('Private');
  await expect(
    admin.setDisabled(administrator, owner.userId, true),
  ).rejects.toMatchObject({ code: 'RESOLVE_REPORTEE_RESPONSIBILITIES_FIRST' });
  await isolated.source.manager.update(
    Task,
    { id: task.id },
    {
      reportee: {
        pkid: (
          await isolated.source.manager.findOneByOrFail(User, {
            id: successor.userId,
          })
        ).pkid,
      },
    },
  );
  await expect(
    admin.setDisabled(administrator, owner.userId, true),
  ).rejects.toMatchObject({ code: 'RESOLVE_OWNERSHIP_FIRST' });
  const member = await isolated.source.manager.findOneOrFail(WorkspaceMember, {
    ...workspaceMemberRead,
    where: { workspace: { id: workspace.id }, user: { id: owner.userId } },
  });
  const next = await isolated.source.manager.findOneOrFail(WorkspaceMember, {
    ...workspaceMemberRead,
    where: { workspace: { id: workspace.id }, user: { id: successor.userId } },
  });
  await workspaceOwnership.transfer(owner, workspace.id, {
    successorUserId: successor.userId,
    expectedRevision: member.revision,
    successorExpectedRevision: next.revision,
    idempotencyKey: randomUUID(),
  });
  await projectOwnership.transfer(
    owner,
    project.id,
    await transferInput(project.id, owner, successor),
  );
  await admin.setDisabled(administrator, owner.userId, true);
  expect(
    (await isolated.source.manager.findOneByOrFail(User, { id: owner.userId }))
      .disabledAt,
  ).toBeInstanceOf(Date);
});

it('discovery requires current workspace membership and opt-in and never returns private identity fields', async () => {
  const owner = await person();
  const stranger = await person();
  const { workspace } = await foundation(owner);
  const optedIn = await person(randomUUID(), 'Discover Person', true);
  await person(randomUUID(), 'Discover Hidden', false);
  const disabled = await person(randomUUID(), 'Discover Disabled', true);
  await isolated.source.manager.update(
    User,
    { id: disabled.userId },
    {
      disabledAt: new Date(),
    },
  );
  const rows = await profiles.discover(owner, workspace.id, 'Discover', 0, 1);
  expect(rows).toEqual([
    {
      id: optedIn.userId,
      displayName: 'Discover Person',
      bio: null,
      profession: null,
      specialty: null,
    },
  ]);
  await expect(
    profiles.discover(stranger, workspace.id, 'Discover', 0, 10),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  await isolated.source.manager.update(
    WorkspaceMember,
    {
      workspace: {
        pkid: (
          await isolated.source.manager.findOneByOrFail(Workspace, {
            id: workspace.id,
          })
        ).pkid,
      },
      user: {
        pkid: (
          await isolated.source.manager.findOneByOrFail(User, {
            id: owner.userId,
          })
        ).pkid,
      },
    },
    { active: false },
  );
  await expect(
    profiles.discover(owner, workspace.id, 'Discover', 0, 10),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
});

it('discovery treats percent and underscore as literal search text', async () => {
  const owner = await person();
  const { workspace } = await foundation(owner);
  const literal = await person(randomUUID(), 'Literal_%_Person', true);
  await person(randomUUID(), 'LiteralAXZPerson', true);
  expect(
    (await profiles.discover(owner, workspace.id, '_%_', 0, 10)).map(
      (row) => row.id,
    ),
  ).toEqual([literal.userId]);
});

it('serializes competing project handovers and replays the committed result before stale revisions', async () => {
  const owner = await person();
  const first = await person();
  const second = await person();
  const { project } = await foundation(owner, [first, second]);
  const firstInput = await transferInput(project.id, owner, first);
  const secondInput = await transferInput(project.id, owner, second);
  const results = await Promise.allSettled([
    projectOwnership.transfer(owner, project.id, firstInput),
    projectOwnership.transfer(owner, project.id, secondInput),
  ]);
  expect(
    results.filter((result) => result.status === 'fulfilled'),
  ).toHaveLength(1);
  const winningInput =
    results[0]?.status === 'fulfilled' ? firstInput : secondInput;
  await expect(
    projectOwnership.transfer(owner, project.id, winningInput),
  ).resolves.toEqual({
    transferred: true,
    successorUserId: winningInput.successorUserId,
  });
  expect(
    await isolated.source.query(
      "select m.id from project_memberships m join project_roles r on r.pkid=m.role_pkid where m.project_pkid=(select pkid from projects where id=$1) and r.protected and r.name='Owner'",
      [project.id],
    ),
  ).toHaveLength(1);
  await expect(
    projectOwnership.transfer(owner, project.id, {
      ...winningInput,
      successorUserId: randomUUID(),
    }),
  ).rejects.toMatchObject({ code: 'IDEMPOTENCY_KEY_REUSED' });
  await isolated.source.manager.update(
    User,
    { id: owner.userId },
    {
      disabledAt: new Date(),
    },
  );
  await expect(
    projectOwnership.transfer(owner, project.id, winningInput),
  ).rejects.toMatchObject({ code: 'SESSION_REVOKED' });
});

it('requires owner authority, fresh revisions and active successors and can transfer archived project ownership', async () => {
  const owner = await person();
  const successor = await person();
  const { project } = await foundation(owner, [successor]);
  const input = await transferInput(project.id, owner, successor);
  await expect(
    projectOwnership.transfer(successor, project.id, {
      ...input,
      successorUserId: owner.userId,
    }),
  ).rejects.toMatchObject({ code: 'OWNER_REQUIRED' });
  await expect(
    projectOwnership.transfer(owner, project.id, {
      ...input,
      expectedRevision: 999,
    }),
  ).rejects.toMatchObject({ code: 'STALE_REVISION' });
  await isolated.source.manager.update(
    ProjectMembership,
    {
      project: {
        pkid: (
          await isolated.source.manager.findOneByOrFail(Project, {
            id: project.id,
          })
        ).pkid,
      },
      user: {
        pkid: (
          await isolated.source.manager.findOneByOrFail(User, {
            id: successor.userId,
          })
        ).pkid,
      },
    },
    { active: false },
  );
  await expect(
    projectOwnership.transfer(owner, project.id, input),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  await isolated.source.manager.update(
    ProjectMembership,
    {
      project: {
        pkid: (
          await isolated.source.manager.findOneByOrFail(Project, {
            id: project.id,
          })
        ).pkid,
      },
      user: {
        pkid: (
          await isolated.source.manager.findOneByOrFail(User, {
            id: successor.userId,
          })
        ).pkid,
      },
    },
    { active: true },
  );
  await isolated.source.manager.update(
    Project,
    { id: project.id },
    {
      archivedAt: new Date(),
    },
  );
  await expect(
    projectOwnership.transfer(owner, project.id, input),
  ).resolves.toEqual({ transferred: true, successorUserId: successor.userId });
});

it('rolls both project grants and saved result back when durable delivery fails late', async () => {
  const owner = await person();
  const successor = await person();
  const { project } = await foundation(owner, [successor]);
  const input = await transferInput(project.id, owner, successor);
  const before = await isolated.source.manager.find(ProjectMembership, {
    ...projectMembershipRead,
    where: { project: { id: project.id } },
    order: { id: 'ASC' },
  });
  await isolated.source.query(
    "create function reject_project_handover() returns trigger language plpgsql as $$ begin if NEW.event_type='PROJECT_OWNERSHIP_TRANSFERRED' then raise exception 'handover delivery failure'; end if; return NEW; end $$",
  );
  await isolated.source.query(
    'create trigger reject_project_handover before insert on event_deliveries for each row execute function reject_project_handover()',
  );
  try {
    await expect(
      projectOwnership.transfer(owner, project.id, input),
    ).rejects.toThrow('handover delivery failure');
    expect(
      await isolated.source.manager.find(ProjectMembership, {
        ...projectMembershipRead,
        where: { project: { id: project.id } },
        order: { id: 'ASC' },
      }),
    ).toEqual(before);
    expect(
      await isolated.source.query(
        'select id from saved_request_results where project_pkid=(select pkid from projects where id=$1)',
        [project.id],
      ),
    ).toHaveLength(0);
  } finally {
    await isolated.source.query(
      'drop trigger reject_project_handover on event_deliveries',
    );
    await isolated.source.query('drop function reject_project_handover()');
  }
});

it('serializes disabling a successor against project ownership acquisition without leaving a disabled owner', async () => {
  const owner = await person();
  const successor = await person();
  const { project } = await foundation(owner, [successor]);
  const input = await transferInput(project.id, owner, successor);
  const results = await Promise.allSettled([
    projectOwnership.transfer(owner, project.id, input),
    admin.setDisabled(administrator, successor.userId, true),
  ]);
  expect(
    results.filter((result) => result.status === 'fulfilled'),
  ).toHaveLength(1);
  expect(results.filter((result) => result.status === 'rejected')).toHaveLength(
    1,
  );
  const user = await isolated.source.manager.findOneByOrFail(User, {
    id: successor.userId,
  });
  const membership = await isolated.source.manager.findOneOrFail(
    ProjectMembership,
    {
      ...projectMembershipRead,
      where: { project: { id: project.id }, user: { id: successor.userId } },
    },
  );
  const role = await isolated.source.manager.findOneOrFail(ProjectRole, {
    ...projectRoleRead,
    where: { id: requireFound(membership.role).id },
  });
  expect(
    Boolean(user.disabledAt) && role.protected && role.name === 'Owner',
  ).toBe(false);
});

it('rolls back account disabling and session revocation if durable delivery fails', async () => {
  const target = await person();
  const userBefore = await isolated.source.manager.findOneByOrFail(User, {
    id: target.userId,
  });
  const sessionBefore = await isolated.source.manager.findOneOrFail(
    UserSession,
    { ...userSessionRead, where: { id: target.sessionId } },
  );
  await isolated.source.query(
    "create function reject_disable_delivery() returns trigger language plpgsql as $$ begin if NEW.event_type='ACCOUNT_DISABLED' then raise exception 'disable delivery failure'; end if; return NEW; end $$",
  );
  await isolated.source.query(
    'create trigger reject_disable_delivery before insert on event_deliveries for each row execute function reject_disable_delivery()',
  );
  try {
    await expect(
      admin.setDisabled(administrator, target.userId, true),
    ).rejects.toThrow('disable delivery failure');
    expect(
      await isolated.source.manager.findOneByOrFail(User, {
        id: target.userId,
      }),
    ).toEqual(userBefore);
    expect(
      await isolated.source.manager.findOneOrFail(UserSession, {
        ...userSessionRead,
        where: { id: target.sessionId },
      }),
    ).toEqual(sessionBefore);
    expect(
      await isolated.source.query(
        "select id from audit_events where resource_id=$1 and event_type='ACCOUNT_DISABLED'",
        [target.userId],
      ),
    ).toHaveLength(0);
  } finally {
    await isolated.source.query(
      'drop trigger reject_disable_delivery on event_deliveries',
    );
    await isolated.source.query('drop function reject_disable_delivery()');
  }
});

it('administrator account search filters name/email before pagination and treats wildcards literally', async () => {
  const literal = await person(randomUUID(), 'Admin_%_Literal');
  await person(randomUUID(), 'AdminAXZLiteral');
  const rows = await admin.list(administrator, 0, 1, 'Admin_%_');
  expect(rows).toHaveLength(1);
  expect(rows[0]?.id).toBe(literal.userId);
  expect(rows[0]?.passwordHash).toBeUndefined();
  const account = await isolated.source.manager.findOneByOrFail(User, {
    id: literal.userId,
  });
  expect(
    (await admin.list(administrator, 0, 10, account.email)).map(
      (row) => row.id,
    ),
  ).toEqual([literal.userId]);
});

it('allows self-assignment lookup without publishing an opted-out profile to other workspace members', async () => {
  const name = `Self-only ${randomUUID()}`;
  const owner = await person(randomUUID(), name, false);
  const peer = await person();
  const { workspace } = await foundation(owner, [peer]);
  const ownResults = await profiles.discover(owner, workspace.id, name, 0, 30);
  expect(ownResults).toEqual([
    {
      id: owner.userId,
      displayName: name,
      bio: null,
      profession: null,
      specialty: null,
    },
  ]);
  expect(await profiles.discover(peer, workspace.id, name, 0, 30)).toEqual([]);
  expect(
    (await isolated.source.manager.findOneByOrFail(User, { id: owner.userId }))
      .discoveryEnabled,
  ).toBe(false);
  await isolated.source.manager.update(
    Workspace,
    { id: workspace.id },
    { discoveryEnabled: false },
  );
  await expect(
    profiles.discover(owner, workspace.id, name, 0, 30),
  ).rejects.toMatchObject({ code: 'DISCOVERY_UNAVAILABLE' });
});

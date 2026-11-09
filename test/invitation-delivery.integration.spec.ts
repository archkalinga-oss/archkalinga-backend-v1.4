import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { isolatedDatabase } from './support/isolated-database.js';
import { Database } from '../src/database/database.js';
import { WorkspaceRole } from '../src/workspaces/entities/workspace-role.entity.js';
import { ProjectRole } from '../src/projects/entities/project-role.entity.js';
import { User } from '../src/users/entities/user.entity.js';
import { WorkspacesService } from '../src/workspaces/services/workspaces.service.js';
import { ProjectsService } from '../src/projects/services/projects.service.js';
import { WorkspaceInvitationsService } from '../src/workspaces/services/invitations.service.js';
import { ProjectInvitationsService } from '../src/projects/services/invitations.service.js';
import { BackgroundJob } from '../src/common/background-jobs/entities/background-job.entity.js';
import { decryptDeliverySecret } from '../src/users/services/token-crypto.js';
import { TestEmailAdapter } from '../src/common/background-jobs/email.js';
import { sendSecurityEmail } from '../src/common/background-jobs/security-email.js';

let isolated: Awaited<ReturnType<typeof isolatedDatabase>>;

let db: Database;

beforeAll(async () => {
  isolated = await isolatedDatabase();
  db = new Database();
  Object.defineProperty(db, 'dataSource', { value: isolated.source });
});

afterAll(async () => {
  await isolated?.close();
});

it('delivers workspace and project invitations with numeric relations and suppresses revoked invitations', async () => {
  const owner = randomUUID();
  await isolated.source.manager.insert(User, {
    id: owner,
    email: `${owner}@example.test`,
    displayName: 'Owner',
    passwordHash: 'unused',
    emailVerifiedAt: new Date(),
  });
  const workspace = await new WorkspacesService(db).create(owner, {
    name: 'Invitation delivery',
  });
  const project = await new ProjectsService(db).create(owner, workspace.id, {
    name: 'Delivery project',
    timezone: 'UTC',
  });
  const workspaceInvites = new WorkspaceInvitationsService(db);
  const projectInvites = new ProjectInvitationsService(db);
  const workspaceRole = await isolated.source.manager.findOneByOrFail(
    WorkspaceRole,
    { workspace: { id: workspace.id }, name: 'Member' },
  );
  const projectRole = await isolated.source.manager.findOneByOrFail(
    ProjectRole,
    { project: { id: project.id }, name: 'Member' },
  );
  const ws = await workspaceInvites.create(owner, workspace.id, {
    email: 'workspace-recipient@example.test',
    roleId: workspaceRole.id,
  });
  const pr = await projectInvites.create(owner, project.id, {
    email: 'project-recipient@example.test',
    roleId: projectRole.id,
  });
  const email = new TestEmailAdapter();
  for (const invite of [ws, pr]) {
    const jobs = await isolated.source.manager.find(BackgroundJob);
    const job = jobs.find(
      (job) =>
        job.payload &&
        typeof job.payload === 'object' &&
        !Array.isArray(job.payload) &&
        job.payload.invitationId === invite.id,
    )!;
    expect(job).toBeDefined();
    const payload = job.payload as Record<string, unknown>;
    if (invite.id === pr.id) {
      const recipient = randomUUID();
      await isolated.source.manager.insert(User, {
        id: recipient,
        email: 'project-recipient@example.test',
        displayName: 'Recipient',
        passwordHash: 'unused',
        emailVerifiedAt: new Date(),
      });
      const token = decryptDeliverySecret(
        String(payload.encryptedToken),
        process.env.SECRET_KEY!,
      );
      await expect(
        projectInvites.decide(recipient, token, true),
      ).rejects.toMatchObject({
        code: 'WORKSPACE_MEMBERSHIP_REQUIRED',
        status: 403,
      });
    }
    await sendSecurityEmail(isolated.source.manager, payload, job.id, email);
    expect(email.sent.get(job.id)?.text).toContain(
      'http://localhost:3000/invitations',
    );
    email.sent.clear();
    if (invite.id === ws.id)
      await workspaceInvites.revoke(owner, workspace.id, invite.id);
    else await projectInvites.revoke(owner, project.id, invite.id);
    await sendSecurityEmail(isolated.source.manager, payload, job.id, email);
    expect(email.sent.size).toBe(0);
  }
});

# Users/foundations key conversion inventory

Prepared from current uncommitted 1.4 source. Public IDs/JWT claims remain UUIDs; writable relationships will store numeric foreign keys. No environment or existing database was accessed.

## Writes and query sites

### src/users/services/queue-security-email.ts

- `13: await manager.query(`

### src/users/services/account.service.ts

- `33: .createQueryBuilder()`
- `70: await manager.update(User, user.id, {`
- `107: await manager.update(`
- `136: await manager.update(User, user.id, {`
- `144: await manager.update(`
- `168: await manager.update(User, user.id, {`
- `174: await manager.update(`

### src/users/services/admin.service.ts

- `5: import { queryRows } from "../../database/query.js";`
- `67: const reporteeDuties = await queryRows<{`
- `76: const workspaces = await queryRows<{`
- `86: const projects = await queryRows<{`
- `138: const duties = await queryRows<{ id: string }>(`
- `145: const owners = await queryRows<{ id: string }>(`
- `152: await manager.update(User, userId, {`
- `158: await manager.update(UserSession, { userId }, { revokedAt: new Date() });`

### src/users/services/otp.service.ts

- `49: await manager.update(`
- `61: await manager.update(UserSession, session.id, {`
- `66: await manager.update(User, user.id, {`
- `89: await manager.update(User, actor.userId, { twoFactorEnabled: enabled });`

### src/users/services/profile.service.ts

- `1: import { queryRows } from "../../database/query.js";`
- `50: await manager.update(User, actor.userId, {`
- `80: return queryRows<{`

### src/users/services/session.service.ts

- `74: await manager.update(`
- `95: await manager.insert(UserSession, {`
- `114: await manager.update(User, user.id, {`
- `119: await manager.insert(UserSession, {`
- `168: await manager.update(UserSession, session.id, {`
- `185: await manager.update(UserSession, session.id, {`
- `203: await manager.update(`
- `211: await manager.update(User, user.id, {`
- `229: await manager.update(`
- `236: await manager.update(UserSession, actor.sessionId, {`
- `239: await manager.update(User, user.id, {`

### src/workspaces/services/invitations.service.ts

- `38: const invite = await manager.save(`
- `58: await manager.query(`
- `127: await manager.upsert(`
- `139: await manager.update(WorkspaceInvite, invite.id, {`
- `170: await manager.update(WorkspaceInvite, invite.id, {`

### src/workspaces/services/members.service.ts

- `36: .createQueryBuilder(WorkspaceMember, "membership")`
- `102: .createQueryBuilder(Task, "task")`
- `112: .createQueryBuilder(ProjectMembership, "membership")`
- `122: await manager.update(WorkspaceMember, membership.id, {`
- `151: const role = await manager.save(`
- `178: await manager.update(WorkspaceRole, roleId, {`
- `209: await manager.delete(WorkspaceRole, roleId);`

### src/workspaces/services/ownership.service.ts

- `4: import { queryRows } from "../../database/query.js";`
- `31: await manager.query(`
- `44: const previous = await queryRows<{ metadata: { requestHash: string } }>(`
- `81: await manager.update(WorkspaceMember, successor.id, {`
- `86: await manager.update(WorkspaceMember, current.id, {`

### src/workspaces/services/workspaces.service.ts

- `25: const workspace = await manager.save(`
- `29: const owner = await manager.save(`
- `38: await manager.insert(WorkspaceRole, {`
- `44: await manager.insert(WorkspaceMember, {`
- `63: .createQueryBuilder(Workspace, "workspace")`
- `110: const updated = await manager.update(`

### src/projects/services/classifications.service.ts

- `47: .createQueryBuilder(classification(kind), "definition")`
- `72: const result = await manager.save(`
- `106: await manager.update(target, id, {`
- `142: await manager.delete(target, id);`

### src/projects/services/invitations.service.ts

- `44: const invite = await manager.save(`
- `64: await manager.query(`
- `149: await manager.upsert(`
- `161: await manager.update(ProjectInvite, invite.id, {`
- `195: await manager.update(ProjectInvite, invite.id, {`

### src/projects/services/members.service.ts

- `1: import { queryRows } from "../../database/query.js";`
- `43: .createQueryBuilder(ProjectMembership, "membership")`
- `72: const rows = await queryRows<{`
- `133: .createQueryBuilder(Task, "task")`
- `146: await manager.update(ProjectMembership, membership.id, {`
- `176: const role = await manager.save(`
- `204: await manager.update(ProjectRole, roleId, {`
- `236: await manager.delete(ProjectRole, roleId);`

### src/projects/services/ownership.service.ts

- `84: await manager.update(ProjectMembership, successor.id, {`
- `89: await manager.update(ProjectMembership, current.id, {`

### src/projects/services/projects.service.ts

- `29: const project = await manager.save(`
- `40: const owner = await manager.save(`
- `49: await manager.insert(ProjectRole, {`
- `55: await manager.insert(ProjectMembership, {`
- `60: await manager.insert(`
- `70: await manager.insert(ProjectCalendar, {`
- `90: .createQueryBuilder(Project, "project")`
- `162: await manager.update(Project, id, {`

### src/projects/services/statuses.service.ts

- `39: await manager.update(ProjectStatus, id, {`
- `46: result = await manager.save(`
- `78: await manager.delete(ProjectStatus, id);`

## Conversion responsibilities

- users: session user relation converts to numeric key; UUID user/session claims and email delivery JSON remain unchanged. Primary-key shortcut updates/deletes become explicit UUID/numeric predicates.
- workspaces: creator user, role workspace, member workspace/user/role and invitation workspace/role/inviter/intended recipient become numeric relations. Locks retain UUID advisory keys.
- projects: workspace/creator/current schedule run, role project, membership project/user/role, invitation project/role/inviter/intended recipient, classification/status project and calendar project become numeric relations.
- Public UUID relation projections remain read-only boundary identifiers. Raw SQL explicitly joins numeric keys and selects UUIDs for responses/history.
- Offboarding projections expose only public UUID identities; discovery reads users directly and needs no conversion.
- Ownership scopes/audit metadata/JWT/security payloads retain UUIDs. Immutable payloads are not backfilled or reserialized.

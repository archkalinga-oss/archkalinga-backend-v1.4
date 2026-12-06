import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { EntityManager } from 'typeorm';
import { isolatedDatabase } from './support/isolated-database.js';
import {
  addTaskComment,
  updateTaskComment,
} from '../src/tasks/services/comments/task-comments.js';
import { getProjectView } from '../src/tasks/queries/views/read-task-views.js';
import { searchTasks } from '../src/tasks/queries/views/search-tasks.js';
import { getProjectDependencies } from '../src/tasks/queries/views/read-task-dependencies.js';
import { ProjectViewDto } from '../src/tasks/dtos/views/task-view.dto.js';
import { TaskSearchDto } from '../src/tasks/dtos/views/task-search.dto.js';
import { lockProject } from '../src/database/query.js';
import { queryRows } from '../src/database/query.js';
import { lockIdentity } from '../src/database/locks.js';
import { applyChecklistAction } from '../src/tasks/services/checklists/apply-checklist-action.js';

let database: Awaited<ReturnType<typeof isolatedDatabase>>;

const user = randomUUID(),
  specialist = randomUUID(),
  outsider = randomUUID(),
  workspace = randomUUID(),
  project = randomUUID(),
  task = randomUUID(),
  entry = randomUUID();

const statuses = {
  TODO: randomUUID(),
  IN_PROGRESS: randomUUID(),
  IN_REVIEW: randomUUID(),
  DONE: randomUUID(),
};

const run = <T>(operation: (manager: EntityManager) => Promise<T>) =>
  database.source.transaction(async (manager) => {
    await lockProject(manager, project);
    return operation(manager);
  });

beforeAll(async () => {
  database = await isolatedDatabase();
  await database.source.transaction(async (manager) => {
    for (const id of [user, specialist, outsider])
      await manager.query(
        'insert into users(id,email,display_name,password_hash) values($1,$2,$3,$4)',
        [id, `${id}@example.test`, 'Member', 'unused'],
      );
    await manager.query(
      'insert into workspaces(id,name,created_by_user_pkid) values($1,$2,(select pkid from users where id=$3))',
      [workspace, 'Documents', user],
    );
    const wr = randomUUID(),
      pr = randomUUID();
    await manager.query(
      'insert into workspace_roles(id,workspace_pkid,name) values($1,(select pkid from workspaces where id=$2),$3)',
      [wr, workspace, 'Member'],
    );
    for (const person of [user, specialist])
      await manager.query(
        'insert into workspace_members(workspace_pkid,user_pkid,role_pkid) values((select pkid from workspaces where id=$1),(select pkid from users where id=$2),(select pkid from workspace_roles where id=$3))',
        [workspace, person, wr],
      );
    await manager.query(
      'insert into projects(id,workspace_pkid,name,created_by_user_pkid) values($1,(select pkid from workspaces where id=$2),$3,(select pkid from users where id=$4))',
      [project, workspace, 'Project', user],
    );
    await manager.query(
      'insert into project_roles(id,project_pkid,name) values($1,(select pkid from projects where id=$2),$3)',
      [pr, project, 'Member'],
    );
    for (const person of [user, specialist])
      await manager.query(
        'insert into project_memberships(project_pkid,user_pkid,role_pkid) values((select pkid from projects where id=$1),(select pkid from users where id=$2),(select pkid from project_roles where id=$3))',
        [project, person, pr],
      );
    for (const [stage, id] of Object.entries(statuses))
      await manager.query(
        'insert into project_statuses(id,project_pkid,name,stage,canonical) values($1,(select pkid from projects where id=$2),$3,$3,true)',
        [id, project, stage],
      );
    await manager.query(
      'insert into tasks(id,project_pkid,reportee_user_pkid,created_by_user_pkid,title) values($1,(select pkid from projects where id=$2),(select pkid from users where id=$3),(select pkid from users where id=$3),$4)',
      [task, project, user, 'Task'],
    );
    await manager.query(
      `insert into task_assignees(project_pkid,task_pkid,user_pkid,status,decided_at) values((select pkid from projects where id=$1),(select pkid from tasks where id=$2),(select pkid from users where id=$3),'ACCEPTED',now())`,
      [project, task, user],
    );
    await manager.query(
      "insert into checklists(id,project_pkid,task_pkid,title,status_pkid,effective_stage) values($1,(select pkid from projects where id=$2),(select pkid from tasks where id=$3),'Entry',(select pkid from project_statuses where id=$4),'TODO')",
      [entry, project, task, statuses.TODO],
    );
  });
});

afterAll(async () => {
  await database?.close();
});

it('preserves comment retries, author revisions, manager deletion and reply ownership', async () => {
  await database.source.query(
    `insert into task_assignees(project_pkid,task_pkid,user_pkid,status,decided_at) values((select pkid from projects where id=$1),(select pkid from tasks where id=$2),(select pkid from users where id=$3),'ACCEPTED',now())`,
    [project, task, specialist],
  );
  const input = { body: 'Discussion', idempotencyKey: randomUUID() };
  const outcomes = await Promise.all([
    run((manager) => addTaskComment(manager, project, task, specialist, input)),
    run((manager) => addTaskComment(manager, project, task, specialist, input)),
  ]);
  expect(outcomes[0].id).toBe(outcomes[1].id);
  await expect(
    run((manager) =>
      updateTaskComment(manager, project, task, outcomes[0].id, user, {
        body: 'Alter someone else',
        expectedRevision: 1,
      }),
    ),
  ).rejects.toMatchObject({ code: 'COMMENT_AUTHOR_REQUIRED' });
  await expect(
    run((manager) =>
      addTaskComment(manager, project, task, user, {
        body: 'Reply',
        idempotencyKey: randomUUID(),
        parentCommentId: randomUUID(),
      }),
    ),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  await run((manager) =>
    updateTaskComment(manager, project, task, outcomes[0].id, specialist, {
      body: 'Revised',
      expectedRevision: 1,
    }),
  );
  await expect(
    run((manager) =>
      updateTaskComment(manager, project, task, outcomes[0].id, specialist, {
        body: 'Stale',
        expectedRevision: 1,
      }),
    ),
  ).rejects.toMatchObject({ code: 'STALE_REVISION' });
  await run((manager) =>
    updateTaskComment(manager, project, task, outcomes[0].id, user, {
      deleted: true,
      expectedRevision: 2,
    }),
  );
  const replay = await run((manager) =>
    addTaskComment(manager, project, task, specialist, input),
  );
  expect(replay.current).toBeNull();
});

it('keeps off-page visible parents in tree and hides unrelated tasks, dependencies and search terms', async () => {
  const parent = randomUUID(),
    hidden = randomUUID(),
    hiddenEntry = randomUUID();
  await run(async (manager) => {
    await manager.query(
      'insert into tasks(id,project_pkid,reportee_user_pkid,created_by_user_pkid,title) values($1,(select pkid from projects where id=$2),(select pkid from users where id=$3),(select pkid from users where id=$3),$4)',
      [parent, project, user, 'Visible parent'],
    );
    await manager.query(
      'update tasks set parent_task_pkid=(select pkid from tasks where id=$1) where id=$2',
      [parent, task],
    );
    await manager.query(
      'insert into tasks(id,project_pkid,reportee_user_pkid,created_by_user_pkid,title) values($1,(select pkid from projects where id=$2),(select pkid from users where id=$3),(select pkid from users where id=$3),$4)',
      [hidden, project, specialist, 'Secret material'],
    );
    await manager.query(
      "insert into checklists(id,project_pkid,task_pkid,title,status_pkid,effective_stage) values($1,(select pkid from projects where id=$2),(select pkid from tasks where id=$3),'Hidden work',(select pkid from project_statuses where id=$4),'TODO')",
      [hiddenEntry, project, hidden, statuses.TODO],
    );
    await manager.query(
      "insert into task_dependencies(project_pkid,predecessor_pkid,successor_pkid,type) values((select pkid from projects where id=$1),(select pkid from tasks where id=$2),(select pkid from tasks where id=$3),'FS')",
      [project, hidden, task],
    );
  });
  const tree = await run((manager) =>
    getProjectView(
      manager,
      project,
      user,
      'tree',
      Object.assign(new ProjectViewDto(), { search: 'Task', limit: 1 }),
    ),
  );
  expect(tree.items).toHaveLength(1);
  expect(tree.items[0]).toMatchObject({
    id: task,
    parent: { id: parent, title: 'Visible parent' },
    reportee: { id: user, displayName: 'Member' },
  });
  expect(JSON.stringify(tree)).not.toContain('Secret');
  const search = await run((manager) =>
    searchTasks(
      manager,
      project,
      user,
      Object.assign(new TaskSearchDto(), { q: 'Secret' }),
    ),
  );
  expect(search.items).toHaveLength(0);
  const dependencies = await run((manager) =>
    getProjectDependencies(manager, project, user),
  );
  expect(dependencies.tasks).toHaveLength(0);
  const board = await run((manager) =>
    getProjectView(manager, project, user, 'board', new ProjectViewDto()),
  );
  expect(board.items).toHaveLength(1);
  expect(board.items[0]).toMatchObject({
    id: entry,
    advisories: ['UNFINISHED_PREDECESSOR'],
  });
  expect(JSON.stringify(board)).not.toContain(hidden);
});

it('shares validated task filters and caller limits with task views', async () => {
  const { listTasks } =
    await import('../src/tasks/queries/tasks/read-tasks.js');
  const { TaskListDto } =
    await import('../src/tasks/dtos/tasks/task-list.dto.js');
  const [membership] = (await database.source.query(
    'select id from project_memberships_uuid_rows where project_id=$1 and user_id=$2',
    [project, specialist],
  )) as { id: string }[];
  const page = Object.assign(new TaskListDto(), {
    assigneeMembershipId: membership!.id,
    stage: 'TODO',
    limit: 1,
    search: 'Task',
  });
  const tasks = await run((manager) => listTasks(manager, project, user, page));
  expect(tasks.items).toHaveLength(1);
  expect(tasks.items[0]?.id).toBe(task);
  const empty = await run((manager) =>
    listTasks(
      manager,
      project,
      user,
      Object.assign(new TaskListDto(), { assigneeMembershipId: randomUUID() }),
    ),
  );
  expect(empty.items).toHaveLength(0);
});

it('returns the complete visible dependency graph beyond ordinary list page sizes', async () => {
  const ids = await run(async (manager) => {
    const nodes = (await manager.query(
      "insert into tasks(project_pkid,reportee_user_pkid,created_by_user_pkid,title) select (select pkid from projects where id=$1),(select pkid from users where id=$2),(select pkid from users where id=$2),'Graph node '||value from generate_series(1,36) as value returning id",
      [project, user],
    )) as { id: string }[];
    for (let index = 1; index < nodes.length; index++)
      await manager.query(
        "insert into task_dependencies(project_pkid,predecessor_pkid,successor_pkid,type) values((select pkid from projects where id=$1),(select pkid from tasks where id=$2),(select pkid from tasks where id=$3),'FS')",
        [project, nodes[index - 1]!.id, nodes[index]!.id],
      );
    return nodes.map((node) => node.id);
  });
  const graph = await run((manager) =>
    getProjectDependencies(manager, project, user),
  );
  expect(graph.tasks).toHaveLength(35);
  expect(
    graph.tasks.every(
      (edge) =>
        ids.includes(edge.predecessorId) && ids.includes(edge.successorId),
    ),
  ).toBe(true);
});

it('paginates filtered board work beyond 100 cards and returns fresh totals after a reviewed item leaves the filter', async () => {
  const ownerTask = randomUUID();
  const cards = await run(async (manager) => {
    await manager.query(
      "insert into tasks(id,project_pkid,reportee_user_pkid,created_by_user_pkid,title) select $1,p.pkid,u.pkid,u.pkid,'Pagination task' from projects p,users u where p.id=$2 and u.id=$3",
      [ownerTask, project, user],
    );
    await manager.query(
      "insert into task_assignees(project_pkid,task_pkid,user_pkid,status,decided_at) select p.pkid,t.pkid,u.pkid,'ACCEPTED',now() from projects p,tasks t,users u where p.id=$1 and t.id=$2 and u.id=$3",
      [project, ownerTask, user],
    );
    return queryRows<{ id: string; rank: number }>(
      manager,
      "insert into checklists(project_pkid,task_pkid,title,rank,status_pkid,effective_stage,duration_days) select p.pkid,t.pkid,'Pagination work '||value,value,s.pkid,'TODO',1 from projects p,tasks t,project_statuses s,generate_series(1,151) as value where p.id=$1 and t.id=$2 and s.id=$3 returning id,rank",
      [project, ownerTask, statuses.TODO],
    );
  });
  const read = async (offset: number, stage: 'TODO' | 'DONE' = 'TODO') => {
    const result = await run((manager) =>
      getProjectView(
        manager,
        project,
        user,
        'board',
        Object.assign(new ProjectViewDto(), {
          search: 'Pagination work',
          stage,
          offset,
          limit: 100,
        }),
      ),
    );
    if (!('nextOffset' in result)) throw new Error('Expected board pagination');
    return result;
  };
  const first = await read(0),
    last = await read(100);
  expect(first).toMatchObject({ total: 151, hasMore: true, nextOffset: 100 });
  expect(last).toMatchObject({ total: 151, hasMore: false, nextOffset: null });
  expect(first.items).toHaveLength(100);
  expect(last.items).toHaveLength(51);
  const ids = [...first.items, ...last.items].map((card) => card.id);
  expect(ids).toEqual(
    cards.sort((a, b) => a.rank - b.rank).map((card) => card.id),
  );
  expect(new Set(ids).size).toBe(151);
  const reviewedId = ids[0];
  if (!reviewedId) throw new Error('Missing board work');
  await database.source.transaction(async (manager) => {
    await lockIdentity(manager, user);
    await lockProject(manager, project);
    await applyChecklistAction(manager, project, reviewedId, user, {
      action: 'SUBMIT',
      expectedRevision: 1,
      idempotencyKey: randomUUID(),
      note: 'Disposable pagination test',
    });
    await applyChecklistAction(manager, project, reviewedId, user, {
      action: 'ACCEPT',
      expectedRevision: 2,
      idempotencyKey: randomUUID(),
    });
  });
  const refreshed = await read(0),
    refreshedLast = await read(100);
  expect(refreshed.total).toBe(150);
  expect(
    [...refreshed.items, ...refreshedLast.items].map((card) => card.id),
  ).toEqual(ids.slice(1));
  const done = await read(0, 'DONE');
  expect(done.total).toBe(1);
  expect(done.items.map((card) => card.id)).toEqual([reviewedId]);
  expect(await read(999)).toMatchObject({
    items: [],
    total: 150,
    hasMore: false,
    nextOffset: null,
  });
});

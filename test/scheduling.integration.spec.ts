import 'reflect-metadata';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import { isolatedDatabase } from './support/isolated-database.js';
import { lockIdentity, lockProject } from '../src/database/locks.js';
import { changeProjectCalendar } from '../src/tasks/services/scheduling/change-project-calendar.js';
import { changeProjectPlanning } from '../src/tasks/services/scheduling/change-project-planning.js';
import {
  addDependency,
  changeScheduleInputs,
} from '../src/tasks/services/scheduling/schedule-inputs.js';
import { restoreScheduleOverride } from '../src/tasks/services/scheduling/restore-schedule-override.js';
import { readProjectCalendar } from '../src/tasks/queries/scheduling/read-project-calendar.js';
import { readGantt } from '../src/tasks/queries/scheduling/read-gantt.js';
import { recalculateProject } from '../src/tasks/services/scheduling/recalculate-project.js';

let db: Awaited<ReturnType<typeof isolatedDatabase>>;

const user = randomUUID(),
  outsider = randomUUID(),
  workspace = randomUUID(),
  project = randomUUID(),
  a = randomUUID(),
  b = randomUUID();

const run = <T>(operation: (manager: EntityManager) => Promise<T>) =>
  db.source.transaction(async (manager) => {
    await lockIdentity(manager, user);
    await lockProject(manager, project);
    return operation(manager);
  });

beforeAll(async () => {
  db = await isolatedDatabase();
  await db.source.transaction(async (manager) => {
    for (const id of [user, outsider])
      await manager.query(
        'insert into users(id,email,display_name,password_hash) values($1,$2,$3,$4)',
        [id, `${id}@example.test`, 'Fixture', 'unused'],
      );
    await manager.query(
      'insert into workspaces(id,name,created_by_user_pkid) values($1,$2,(select pkid from users where id=$3))',
      [workspace, 'Fixture', user],
    );
    const wr = randomUUID(),
      pr = randomUUID();
    await manager.query(
      "insert into workspace_roles(id,workspace_pkid,name,permissions) values($1,(select pkid from workspaces where id=$2),'Owner','[\"*\"]'::jsonb)",
      [wr, workspace],
    );
    await manager.query(
      'insert into workspace_members(workspace_pkid,user_pkid,role_pkid) values((select pkid from workspaces where id=$1),(select pkid from users where id=$2),(select pkid from workspace_roles where id=$3))',
      [workspace, user, wr],
    );
    await manager.query(
      "insert into projects(id,workspace_pkid,name,created_by_user_pkid,planned_start_date) values($1,(select pkid from workspaces where id=$2),'Fixture',(select pkid from users where id=$3),'2026-10-26')",
      [project, workspace, user],
    );
    await manager.query(
      "insert into project_roles(id,project_pkid,name,permissions) values($1,(select pkid from projects where id=$2),'Owner','[\"*\"]'::jsonb)",
      [pr, project],
    );
    await manager.query(
      'insert into project_memberships(project_pkid,user_pkid,role_pkid) values((select pkid from projects where id=$1),(select pkid from users where id=$2),(select pkid from project_roles where id=$3))',
      [project, user, pr],
    );
    for (const stage of ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'])
      await manager.query(
        'insert into project_statuses(project_pkid,name,stage,canonical) values((select pkid from projects where id=$1),$2,$2,true)',
        [project, stage],
      );
    for (const id of [a, b])
      await manager.query(
        'insert into tasks(id,project_pkid,title,reportee_user_pkid,created_by_user_pkid,duration_days) values($1,(select pkid from projects where id=$2),$3,(select pkid from users where id=$4),(select pkid from users where id=$4),1)',
        [id, project, id, user],
      );
  });
});

afterAll(async () => {
  await db?.close();
});

async function revision() {
  return Number(
    (
      await db.source.query(
        'select schedule_input_revision from projects_uuid_rows where id=$1',
        [project],
      )
    )[0].schedule_input_revision,
  );
}

async function pointer() {
  return (
    await db.source.query(
      'select current_schedule_run_id from projects_uuid_rows where id=$1',
      [project],
    )
  )[0].current_schedule_run_id as string;
}

it('atomically saves calendar, immutable run, audit and retry result', async () => {
  const input = {
    expectedRevision: 0,
    idempotencyKey: randomUUID(),
    timezone: 'UTC',
    workingWeekdays: [1, 2, 3, 4, 5],
    hoursPerDay: 8,
    exceptions: [],
    reason: 'Project calendar',
  };
  const first = await run((manager) =>
    changeProjectCalendar(manager, project, user, input),
  );
  const second = await run((manager) =>
    changeProjectCalendar(manager, project, user, input),
  );
  expect(second).toEqual({ ...first, replayed: true });
  expect(
    await db.source.query(
      'select id from task_schedule_calculation_runs_uuid_rows where project_id=$1',
      [project],
    ),
  ).toHaveLength(1);
  expect(
    await run((manager) => readProjectCalendar(manager, project, user)),
  ).toMatchObject({
    inputRevision: 1,
    timezone: 'UTC',
    workingWeekdays: [1, 2, 3, 4, 5],
  });
  await expect(
    run((manager) => readProjectCalendar(manager, project, outsider)),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
});

it('rolls an invalid calendar back while preserving last valid schedule', async () => {
  const previous = await pointer(),
    before = await revision();
  await expect(
    run((manager) =>
      changeProjectCalendar(manager, project, user, {
        expectedRevision: before,
        idempotencyKey: randomUUID(),
        timezone: 'not/a_timezone',
        workingWeekdays: [1],
        hoursPerDay: 8,
        exceptions: [],
        reason: 'Invalid fixture',
      }),
    ),
  ).rejects.toThrow();
  expect(await pointer()).toBe(previous);
  expect(await revision()).toBe(before);
  expect(
    await run((manager) => readProjectCalendar(manager, project, user)),
  ).toMatchObject({ timezone: 'UTC', workingWeekdays: [1, 2, 3, 4, 5] });
});

it('rejects a dependency cycle without partial edge, run, retry or audit writes', async () => {
  await run((manager) =>
    addDependency(manager, project, user, 'task', {
      predecessorId: a,
      successorId: b,
      type: 'FS',
      lagDays: 0,
      expectedRevision: 1,
      idempotencyKey: randomUUID(),
    }),
  );
  const previous = await pointer(),
    before = await revision();
  const counts = await db.source.query(
    'select (select count(*) from task_schedule_calculation_runs_uuid_rows) runs,(select count(*) from saved_request_results_uuid_rows) results,(select count(*) from audit_events_uuid_rows) audits',
  );
  await expect(
    run((manager) =>
      addDependency(manager, project, user, 'task', {
        predecessorId: b,
        successorId: a,
        type: 'FS',
        lagDays: 0,
        expectedRevision: before,
        idempotencyKey: randomUUID(),
      }),
    ),
  ).rejects.toThrow();
  expect(await pointer()).toBe(previous);
  expect(await revision()).toBe(before);
  expect(
    await db.source.query(
      'select id from task_dependencies_uuid_rows where project_id=$1',
      [project],
    ),
  ).toHaveLength(1);
  expect(
    await db.source.query(
      'select (select count(*) from task_schedule_calculation_runs_uuid_rows) runs,(select count(*) from saved_request_results_uuid_rows) results,(select count(*) from audit_events_uuid_rows) audits',
    ),
  ).toEqual(counts);
  const gantt = await run((manager) =>
    readGantt(manager, project, user, { offset: 0, limit: 1 }),
  );
  expect(gantt.items).toHaveLength(1);
  expect(gantt.hasMore).toBe(true);
  await expect(
    run((manager) =>
      readGantt(manager, project, outsider, { offset: 0, limit: 1 }),
    ),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
});

it('restores prior manual inputs as a new audited calculation and keeps old outputs immutable', async () => {
  const oldRun = await pointer();
  await run((manager) =>
    changeScheduleInputs(manager, project, user, 'task', a, {
      expectedRevision: 1,
      idempotencyKey: randomUUID(),
      durationDays: 2,
      earliestStartDate: null,
      manualStartDate: '2026-11-02',
      manualFinishDate: null,
      reason: 'Manual date',
    }),
  );
  const event = (
    await db.source.query(
      "select id from audit_events_uuid_rows where resource_id=$1 and event_type='SCHEDULE_OVERRIDE' order by created_at desc limit 1",
      [a],
    )
  )[0] as { id: string };
  await run((manager) =>
    restoreScheduleOverride(manager, project, user, event.id, {
      expectedRevision: 2,
      idempotencyKey: randomUUID(),
      reason: 'Return to prior inputs',
    }),
  );
  expect(
    await db.source.query(
      'select duration_days::float as duration_days,manual_start_date::text as manual_start_date from tasks_uuid_rows where id=$1',
      [a],
    ),
  ).toEqual([{ duration_days: 1, manual_start_date: null }]);
  expect(
    await db.source.query(
      'select id from schedule_results_uuid_rows where run_id=$1',
      [oldRun],
    ),
  ).toHaveLength(2);
  await expect(
    db.source.query(
      "update schedule_results set explanation='{}'::jsonb where run_pkid=(select pkid from task_schedule_calculation_runs where id=$1)",
      [oldRun],
    ),
  ).rejects.toThrow();
});

it('changes planning with project revision and replays before stale revision rejection', async () => {
  const projectRevision = Number(
    (
      await db.source.query(
        'select revision from projects_uuid_rows where id=$1',
        [project],
      )
    )[0].revision,
  );
  const input = {
    expectedRevision: projectRevision,
    idempotencyKey: randomUUID(),
    plannedStartDate: '2026-10-27',
    requiredFinishDate: null,
    reason: 'Shift kickoff',
  };
  const first = await run((manager) =>
    changeProjectPlanning(manager, project, user, input),
  );
  expect(
    await run((manager) =>
      changeProjectPlanning(manager, project, user, input),
    ),
  ).toEqual({ ...first, replayed: true });
  expect(
    await db.source.query(
      'select planned_start_date::text as planned_start_date from projects_uuid_rows where id=$1',
      [project],
    ),
  ).toEqual([{ planned_start_date: '2026-10-27' }]);
});

it('orders Gantt task groups and checklist ranks before pagination without rewriting a saved run', async () => {
  const first = 'ffffffff-ffff-4fff-8fff-fffffffffff0';
  const tiedLater = '22222222-2222-4222-8222-222222222220';
  const tiedEarlier = '11111111-1111-4111-8111-111111111110';
  await run(async (manager) => {
    await manager.query(
      'update tasks set rank=case when id=$1 then 10 else 0 end where project_pkid=(select pkid from projects where id=$2)',
      [a, project],
    );
    for (const [id, rank, earliest] of [
      [first, 0, '2026-11-10'],
      [tiedLater, 10, null],
      [tiedEarlier, 10, null],
    ])
      await manager.query(
        "insert into checklists(id,project_pkid,task_pkid,title,rank,status_pkid,effective_stage,duration_days,earliest_start_date) values($1,(select pkid from projects where id=$2),(select pkid from tasks where id=$3),'Ordered fixture',$4,(select pkid from project_statuses where project_pkid=(select pkid from projects where id=$2) and stage='TODO' and canonical),'TODO',1,$5)",
        [id, project, a, rank, earliest],
      );
    await recalculateProject(manager, project, user, 'ORDERING_FIXTURE');
  });
  const runId = await pointer();
  const saved = await db.source.query(
    'select id, early_start_date, early_finish_date, explanation from schedule_results_uuid_rows where run_id=$1 order by id',
    [runId],
  );
  const all = await run((manager) =>
    readGantt(manager, project, user, { runId, offset: 0, limit: 100 }),
  );
  expect(all.items.map((item) => item.id)).toEqual([
    b,
    a,
    first,
    tiedEarlier,
    tiedLater,
  ]);
  expect(all.items.find((item) => item.id === first)?.earlyStart).toBe(
    '2026-11-10',
  );
  const page = await run((manager) =>
    readGantt(manager, project, user, {
      runId,
      kind: 'checklist',
      offset: 1,
      limit: 1,
    }),
  );
  expect(page.items.map((item) => item.id)).toEqual([tiedEarlier]);
  expect(page).toMatchObject({ hasMore: true, nextOffset: 2 });
  await db.source.query('update checklists set rank=0 where id=$1', [
    tiedLater,
  ]);
  const reordered = await run((manager) =>
    readGantt(manager, project, user, { runId, offset: 0, limit: 100 }),
  );
  expect(reordered.items.map((item) => item.id)).toEqual([
    b,
    a,
    tiedLater,
    first,
    tiedEarlier,
  ]);
  expect(
    await db.source.query(
      'select id, early_start_date, early_finish_date, explanation from schedule_results_uuid_rows where run_id=$1 order by id',
      [runId],
    ),
  ).toEqual(saved);
  expect(await pointer()).toBe(runId);
});

it('keeps pinned Gantt pages on their original calculation when a newer run is published between requests', async () => {
  const originalRunId = await pointer();
  const original = await run((manager) =>
    readGantt(manager, project, user, {
      runId: originalRunId,
      offset: 0,
      limit: 100,
    }),
  );
  const first = await run((manager) =>
    readGantt(manager, project, user, { offset: 0, limit: 2 }),
  );
  expect(first.runId).toBe(originalRunId);
  expect(first.nextOffset).toBe(2);
  await run(async (manager) => {
    await manager.query('update checklists set duration_days=3 where id=$1', [
      'ffffffff-ffff-4fff-8fff-fffffffffff0',
    ]);
    await recalculateProject(
      manager,
      project,
      user,
      'PAGINATION_RECALCULATION',
    );
  });
  const current = await run((manager) =>
    readGantt(manager, project, user, { offset: 0, limit: 100 }),
  );
  expect(current.runId).not.toBe(originalRunId);
  expect(current.items).not.toEqual(original.items);
  const items = [...first.items],
    dependencies = [...first.dependencies];
  let offset = first.nextOffset;
  while (offset !== null) {
    const page = await run((manager) =>
      readGantt(manager, project, user, {
        runId: originalRunId,
        offset: offset ?? 0,
        limit: 2,
      }),
    );
    expect(page.runId).toBe(originalRunId);
    expect(page.hasMore).toBe(page.nextOffset !== null);
    items.push(...page.items);
    dependencies.push(...page.dependencies);
    offset = page.nextOffset;
  }
  expect(items).toEqual(original.items);
  expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
  expect(dependencies.map((edge) => edge.id).sort()).toEqual(
    original.dependencies.map((edge) => edge.id).sort(),
  );
  expect(new Set(dependencies.map((edge) => edge.id)).size).toBe(
    dependencies.length,
  );
  const exhausted = await run((manager) =>
    readGantt(manager, project, user, {
      runId: originalRunId,
      offset: items.length,
      limit: 2,
    }),
  );
  expect(exhausted).toMatchObject({
    runId: originalRunId,
    items: [],
    dependencies: [],
    hasMore: false,
    nextOffset: null,
  });
  await expect(
    run((manager) =>
      readGantt(manager, project, user, {
        runId: randomUUID(),
        offset: 0,
        limit: 2,
      }),
    ),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
});

it('rechecks current consent and membership for every pinned Gantt page and hides edges with invisible endpoints', async () => {
  const roleId = randomUUID(),
    assignmentId = randomUUID();
  await db.source.transaction(async (manager) => {
    for (const id of [user, outsider].sort()) await lockIdentity(manager, id);
    await lockProject(manager, project);
    await manager.query(
      "insert into workspace_members(workspace_pkid,user_pkid,role_pkid) select w.pkid,u.pkid,r.pkid from workspaces w,users u,workspace_roles r where w.id=$1 and u.id=$2 and r.workspace_pkid=w.pkid and r.name='Owner'",
      [workspace, outsider],
    );
    await manager.query(
      "insert into project_roles(id,project_pkid,name,permissions) select $1,pkid,'Pagination reader','[]'::jsonb from projects where id=$2",
      [roleId, project],
    );
    await manager.query(
      'insert into project_memberships(project_pkid,user_pkid,role_pkid) select p.pkid,u.pkid,r.pkid from projects p,users u,project_roles r where p.id=$1 and u.id=$2 and r.id=$3',
      [project, outsider, roleId],
    );
    await manager.query(
      "insert into task_assignees(id,project_pkid,task_pkid,user_pkid,status) select $1,p.pkid,t.pkid,u.pkid,'PENDING' from projects p,tasks t,users u where p.id=$2 and t.id=$3 and u.id=$4",
      [assignmentId, project, a, outsider],
    );
  });
  const runId = await pointer();
  const page = (offset: number) =>
    db.source.transaction((manager) =>
      readGantt(manager, project, outsider, { runId, offset, limit: 1 }),
    );
  expect(await page(0)).toMatchObject({
    items: [],
    dependencies: [],
    hasMore: false,
  });
  await db.source.query(
    "update task_assignees set status='ACCEPTED',decided_at=now() where id=$1",
    [assignmentId],
  );
  const accepted = await page(0);
  expect(accepted.items.map((item) => item.id)).toEqual([a]);
  expect(accepted.hasMore).toBe(true);
  expect(accepted.dependencies).toEqual([]);
  await db.source.query(
    "update task_assignees set status='CANCELLED',decided_at=now(),revision=revision+1 where id=$1",
    [assignmentId],
  );
  expect(await page(1)).toMatchObject({
    items: [],
    dependencies: [],
    hasMore: false,
    nextOffset: null,
  });
  await db.source.query(
    'update project_memberships set active=false where project_pkid=(select pkid from projects where id=$1) and user_pkid=(select pkid from users where id=$2)',
    [project, outsider],
  );
  await expect(page(1)).rejects.toMatchObject({ code: 'NOT_FOUND' });
});

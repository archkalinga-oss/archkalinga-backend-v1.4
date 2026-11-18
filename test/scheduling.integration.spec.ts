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

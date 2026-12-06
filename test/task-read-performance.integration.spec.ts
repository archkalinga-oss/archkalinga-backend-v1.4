import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { EntityManager } from 'typeorm';
import { Database } from '../src/database/database.js';
import { lockIdentity, lockProject } from '../src/database/locks.js';
import { queryRows } from '../src/database/query.js';
import { WorkspacesService } from '../src/workspaces/services/workspaces.service.js';
import { ProjectsService } from '../src/projects/services/projects.service.js';
import { ProjectViewDto } from '../src/tasks/dtos/views/task-view.dto.js';
import { getProjectView } from '../src/tasks/queries/views/read-task-views.js';
import { readTask } from '../src/tasks/queries/tasks/read-tasks.js';
import { recalculateProject } from '../src/tasks/services/scheduling/recalculate-project.js';
import { isolatedDatabase } from './support/isolated-database.js';

let isolated: Awaited<ReturnType<typeof isolatedDatabase>>;

const actor = randomUUID();

let projectId: string, firstTask: string;

const phase = process.env.READ_PERFORMANCE_PHASE;

beforeAll(async () => {
  isolated = await isolatedDatabase();
  const db = new Database();
  Object.defineProperty(db, 'dataSource', { value: isolated.source });
  await isolated.source.query(
    "insert into users(id,email,display_name,password_hash) values($1,$2,'Performance reader','unused')",
    [actor, `${actor}@example.test`],
  );
  const workspace = await new WorkspacesService(db).create(actor, {
    name: 'Disposable read profile',
  });
  const project = await new ProjectsService(db).create(actor, workspace.id, {
    name: 'Disposable read profile',
    timezone: 'UTC',
    plannedStartDate: '2026-10-05',
  });
  projectId = project.id;
  await isolated.source.transaction(async (manager) => {
    await lockIdentity(manager, actor);
    await lockProject(manager, projectId);
    const tasks = await queryRows<{ id: string; rank: number }>(
      manager,
      "insert into tasks(project_pkid,reportee_user_pkid,created_by_user_pkid,title,description,rank,duration_days) select p.pkid,u.pkid,u.pkid,'Task '||value,to_jsonb(repeat('Task context ',24)),value,1 from projects p,users u,generate_series(1,76) value where p.id=$1 and u.id=$2 returning id,rank",
      [projectId, actor],
    );
    const first = tasks.find((task) => task.rank === 1);
    if (!first) throw new Error('Missing profile task');
    firstTask = first.id;
    await manager.query(
      "insert into checklists(project_pkid,task_pkid,title,description,rank,status_pkid,effective_stage,duration_days) select p.pkid,t.pkid,'Work '||value,repeat('Checklist context ',24),value,s.pkid,'DONE',1 from projects p,tasks t,project_statuses s,generate_series(1,482) value where p.id=$1 and t.project_pkid=p.pkid and t.rank=1+((value-1)%76) and s.project_pkid=p.pkid and s.stage='DONE' and s.canonical",
      [projectId],
    );
    await manager.query(
      'update checklists set title=$2 where project_pkid=(select pkid from projects where id=$1) and rank=1',
      [projectId, 'Budget %_\\ review'],
    );
    await manager.query(
      "insert into checklist_submissions(project_pkid,checklist_entry_pkid,submitted_by_user_pkid,decided_by_user_pkid,attempt_number,outcome,decided_at) select p.pkid,c.pkid,u.pkid,u.pkid,1,'ACCEPTED',now() from projects p,checklists c,users u where p.id=$1 and c.project_pkid=p.pkid and u.id=$2",
      [projectId, actor],
    );
    await manager.query(
      "insert into task_assignees(project_pkid,task_pkid,user_pkid,status,decided_at) select p.pkid,t.pkid,u.pkid,'ACCEPTED',now() from projects p,tasks t,users u where p.id=$1 and t.project_pkid=p.pkid and u.id=$2",
      [projectId, actor],
    );
    await manager.query(
      "insert into task_dependencies(project_pkid,predecessor_pkid,successor_pkid,type) select p.pkid,a.pkid,b.pkid,'FS' from projects p,tasks a,tasks b,generate_series(1,75) value where p.id=$1 and a.project_pkid=p.pkid and b.project_pkid=p.pkid and a.rank=value and b.rank=value+1",
      [projectId],
    );
    await manager.query(
      "insert into task_dependencies(project_pkid,predecessor_pkid,successor_pkid,type) select p.pkid,a.pkid,b.pkid,'FS' from projects p,tasks a,tasks b,generate_series(3,20) value where p.id=$1 and a.project_pkid=p.pkid and b.project_pkid=p.pkid and a.rank=1 and b.rank=value",
      [projectId],
    );
    await manager.query(
      "insert into checklist_dependencies(project_pkid,predecessor_pkid,successor_pkid,type) select p.pkid,a.pkid,b.pkid,'FS' from projects p,checklists a,checklists b,generate_series(2,14) value where p.id=$1 and a.project_pkid=p.pkid and b.project_pkid=p.pkid and a.rank=1 and b.rank=value",
      [projectId],
    );
    await recalculateProject(
      manager,
      projectId,
      actor,
      'DISPOSABLE_READ_PROFILE',
    );
  });
});

afterAll(async () => {
  await isolated?.close();
});

async function measure(
  operation: (manager: EntityManager) => Promise<unknown>,
) {
  const runner = isolated.source.createQueryRunner();
  await runner.connect();
  const original = runner.query.bind(runner);
  let queries = 0,
    bytes = 0,
    rows = 0,
    checklistDetailRows = 0;
  const spy = vi
    .spyOn(runner, 'query')
    .mockImplementation(
      async (sql: string, parameters?: unknown[], structured?: true) => {
        const result = await original(sql, parameters, true);
        queries++;
        const records: unknown = result.records;
        if (Array.isArray(records)) {
          rows += records.length;
          bytes += Buffer.byteLength(JSON.stringify(records));
          if (sql.includes('AS "Checklist_title"'))
            checklistDetailRows = Math.max(checklistDetailRows, records.length);
        }
        const raw: unknown = result.raw;
        return structured ? result : raw;
      },
    );
  const start = performance.now();
  try {
    await runner.startTransaction();
    await lockIdentity(runner.manager, actor);
    await lockProject(runner.manager, projectId);
    const result = await operation(runner.manager);
    await runner.commitTransaction();
    return {
      result,
      metrics: {
        ms: performance.now() - start,
        queries,
        bytes,
        rows,
        checklistDetailRows,
      },
    };
  } finally {
    if (runner.isTransactionActive) await runner.rollbackTransaction();
    spy.mockRestore();
    await runner.release();
  }
}

it('profiles fixed authorized board/detail reads and bounds checklist detail hydration to the page', async () => {
  const board = (manager: EntityManager) =>
    getProjectView(
      manager,
      projectId,
      actor,
      'board',
      Object.assign(new ProjectViewDto(), { limit: 100 }),
    );
  const detail = (manager: EntityManager) =>
    readTask(manager, projectId, firstTask, actor);
  await measure(board);
  await measure(detail);
  const samples = { board: [], detail: [] } as {
    board: Array<Awaited<ReturnType<typeof measure>>['metrics']>;
    detail: Array<Awaited<ReturnType<typeof measure>>['metrics']>;
  };
  for (let index = 0; index < 10; index++) {
    const page = await measure(board),
      task = await measure(detail);
    expect(page.result).toMatchObject({
      total: 482,
      hasMore: true,
      nextOffset: 100,
    });
    expect(page.result).toHaveProperty('items.length', 100);
    samples.board.push(page.metrics);
    samples.detail.push(task.metrics);
    if (phase !== 'before') {
      expect(page.metrics.checklistDetailRows).toBeLessThanOrEqual(100);
      expect(task.metrics.checklistDetailRows).toBeLessThanOrEqual(7);
    }
  }
  const percentile = (values: number[], fraction: number) =>
    [...values].sort((a, b) => a - b)[Math.ceil(values.length * fraction) - 1];
  const summarize = (values: typeof samples.board) => ({
    p50Ms: percentile(
      values.map((value) => value.ms),
      0.5,
    ),
    p95Ms: percentile(
      values.map((value) => value.ms),
      0.95,
    ),
    ...values[0],
    ms: undefined,
  });
  const report = {
    phase: phase ?? 'regression',
    fixture: {
      tasks: 76,
      checklists: 482,
      dependencies: 106,
      descriptions: '432-character checklist context',
      samplesPerPath: 10,
      warmupsPerPath: 1,
    },
    board: summarize(samples.board),
    detail: summarize(samples.detail),
  };
  if (phase === 'before' || phase === 'after') {
    await mkdir('.data/workflow-testing', { recursive: true });
    await writeFile(
      `.data/workflow-testing/read-performance-${phase}.json`,
      JSON.stringify(report, null, 2),
      { mode: 0o600 },
    );
  }
  console.info('DISPOSABLE_READ_PROFILE', JSON.stringify(report));
});

it('preserves literal search characters and confirmed empty-page totals', async () => {
  for (const search of ['%', '_', '\\']) {
    const result = await measure((manager) =>
      getProjectView(
        manager,
        projectId,
        actor,
        'board',
        Object.assign(new ProjectViewDto(), { search, limit: 100 }),
      ),
    );
    expect(result.result).toMatchObject({
      total: 1,
      hasMore: false,
      nextOffset: null,
    });
    expect(result.result).toHaveProperty('items.0.title', 'Budget %_\\ review');
  }
  const empty = await measure((manager) =>
    getProjectView(
      manager,
      projectId,
      actor,
      'board',
      Object.assign(new ProjectViewDto(), {
        search: 'no matching work',
        limit: 100,
      }),
    ),
  );
  expect(empty.result).toMatchObject({
    total: 0,
    items: [],
    hasMore: false,
    nextOffset: null,
  });
  if (phase !== 'before') expect(empty.metrics.checklistDetailRows).toBe(0);
});

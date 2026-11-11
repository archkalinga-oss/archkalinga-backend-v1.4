import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Prepared only; application databases must not be migrated automatically. */
export class TaskAssignmentConsent1800000000012 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(
      `alter table task_assignees add column status text not null default 'PENDING' check(status in ('PENDING','ACCEPTED','DECLINED','CANCELLED')), add column revision integer not null default 1 check(revision>0), add column decided_at timestamptz, add constraint task_assignment_decision check ((status='PENDING' and decided_at is null) or (status<>'PENDING' and decided_at is not null))`,
    );
    const rows: unknown = await runner.query(
      "select pg_get_viewdef('task_assignees_uuid_rows'::regclass,true) as definition",
    );
    const row: unknown = Array.isArray(rows) ? rows[0] : undefined;
    if (
      !row ||
      typeof row !== 'object' ||
      !('definition' in row) ||
      typeof row.definition !== 'string'
    )
      throw new Error('TASK_ASSIGNMENT_PROJECTION_REQUIRED');
    await runner.query(
      `create or replace view task_assignees_uuid_rows as select original.*, a.status,a.revision,a.decided_at from (${row.definition.replace(/;\s*$/, '')}) original join task_assignees a on a.id=original.id`,
    );
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query('drop view task_assignees_uuid_rows');
    await runner.query(
      'alter table task_assignees drop constraint task_assignment_decision,drop column status,drop column revision,drop column decided_at',
    );
    await runner.query(
      'create view task_assignees_uuid_rows as select a.id,p.id as project_id,t.id as task_id,u.id as user_id,a.created_at from task_assignees a join projects p on p.pkid=a.project_pkid join tasks t on t.pkid=a.task_pkid join users u on u.pkid=a.user_pkid',
    );
  }
}

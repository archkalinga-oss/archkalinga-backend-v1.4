import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Prepared only: pending offers do not enroll their recipients in a project. */
export class AppWideTaskOffers1800000000013 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(
      'alter table task_assignees drop constraint task_assignees_project_id_user_id_fkey',
    );
  }

  async down(runner: QueryRunner): Promise<void> {
    // Refuse rollback while non-member offers exist rather than deleting history.
    await runner.query(
      'alter table task_assignees add constraint task_assignees_project_id_user_id_fkey foreign key(project_pkid,user_pkid) references project_memberships(project_pkid,user_pkid) on delete restrict',
    );
  }
}

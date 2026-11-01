import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Rename storage without rewriting rows, UUIDs, history or relationship columns. */
export class RenameChecklists1800000000011 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await this.rename(queryRunner, 'checklist_entries', 'checklists');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await this.rename(queryRunner, 'checklists', 'checklist_entries');
  }

  private async rename(
    queryRunner: QueryRunner,
    from: 'checklist_entries' | 'checklists',
    to: 'checklist_entries' | 'checklists',
  ): Promise<void> {
    // Names are internal literals. Transactional DDL keeps all changes atomic.
    await queryRunner.query("SET LOCAL lock_timeout = '10s'");
    await queryRunner.query(`ALTER TABLE public.${from} RENAME TO ${to}`);
    await queryRunner.query(
      `ALTER VIEW public.${from}_uuid_rows RENAME TO ${to}_uuid_rows`,
    );

    // PostgreSQL tracks table/view/FK dependencies by OID, but PL/pgSQL text
    // (including TG_TABLE_NAME comparisons and %ROWTYPE) must be updated.
    const rows: unknown = await queryRunner.query(
      "SELECT pg_get_functiondef('public.validate_checklist_entry_state()'::regprocedure) AS definition",
    );
    const row: unknown = Array.isArray(rows) ? rows[0] : undefined;
    if (
      typeof row !== 'object' ||
      row === null ||
      !('definition' in row) ||
      typeof row.definition !== 'string' ||
      !row.definition.includes(from)
    ) {
      throw new Error('CHECKLIST_WORKFLOW_FUNCTION_REQUIRED');
    }
    await queryRunner.query(row.definition.replaceAll(from, to));
    // Constraint, index and sequence names are retained: their definitions and
    // ownership survive ALTER TABLE without dropping or rebuilding anything.
  }
}

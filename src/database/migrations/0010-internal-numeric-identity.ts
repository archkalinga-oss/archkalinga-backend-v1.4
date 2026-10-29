import { readFile } from 'node:fs/promises';
import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Prepared schema transition. Existing application databases require separately authorized adoption. */
export class InternalNumericIdentity1800000000010 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    const sql = await readFile(
      new URL('./sql/0010_internal_numeric_identity.sql', import.meta.url),
      'utf8',
    );
    await queryRunner.query(sql);
  }

  async down(): Promise<void> {
    throw new Error(
      'Numeric identity recovery requires the documented reviewed reverse mapping or backup; destructive rollback is disabled.',
    );
  }
}

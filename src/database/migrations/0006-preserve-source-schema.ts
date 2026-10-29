import { readFile } from 'node:fs/promises';
import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Preserves the reviewed source SQL, including integrity triggers. */
export class PreserveSourceSchema1800000000006 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    const sql = await readFile(
      new URL('./sql/0006_outbox_delivery_timestamp.sql', import.meta.url),
      'utf8',
    );
    await queryRunner.query(sql);
  }

  async down(): Promise<void> {
    throw new Error(
      'Destructive schema rollback is intentionally unsupported.',
    );
  }
}

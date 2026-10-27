import { readFile } from "node:fs/promises";
import type { MigrationInterface, QueryRunner } from "typeorm";

/** Preserves the reviewed source SQL, including integrity triggers. */
export class PreserveSourceSchema1800000000009 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    const sql = await readFile(
      new URL("./sql/0009_plain_english_storage_names.sql", import.meta.url),
      "utf8",
    );
    await queryRunner.query(sql);
  }

  async down(): Promise<void> {
    throw new Error(
      "Destructive schema rollback is intentionally unsupported.",
    );
  }
}

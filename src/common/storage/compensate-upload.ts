import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import type { EntityManager } from 'typeorm';
import { Database } from '../../database/database.js';
import { Storage } from './storage.js';
import { queryRows } from '../../database/query.js';

export async function hasLiveFileReference(
  manager: EntityManager,
  key: string,
): Promise<boolean> {
  const rows = await queryRows<{ live: boolean }>(
    manager,
    `select exists(select 1 from task_document_attachments_uuid_rows where storage_key=$1 and tombstoned_at is null
  union all select 1 from change_request_message_attachments_uuid_rows where storage_key=$1 and tombstoned_at is null) as live`,
    [key],
  );
  return rows[0]?.live === true;
}

export async function compensateUpload(
  db: Database,
  storage: Storage,
  key: string,
): Promise<void> {
  try {
    await db.transaction(async (manager) => {
      await manager.query(
        'select pg_advisory_xact_lock(hashtextextended($1,0))',
        [`storage:${key}`],
      );
      if (!(await hasLiveFileReference(manager, key)))
        await storage.remove(key);
    });
  } catch {
    try {
      await db.transaction(async (manager) => {
        await manager.query(
          "insert into event_deliveries(event_type,payload) values('STORAGE_CLEANUP',$1::jsonb)",
          [JSON.stringify({ kind: 'STORAGE_CLEANUP', storageKey: key })],
        );
      });
    } catch {
      const folder = resolve(
        process.env.STORAGE_CLEANUP_DIRECTORY ?? '.data/storage-cleanup',
      );
      await mkdir(folder, { recursive: true });
      await writeFile(
        resolve(folder, `${randomUUID()}.json`),
        JSON.stringify({ kind: 'STORAGE_CLEANUP', storageKey: key }),
        { mode: 0o600 },
      );
    }
  }
}

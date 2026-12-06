import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { isolatedDatabase } from './support/isolated-database.js';

it('fingerprints all 41 retained application tables read-only and detects changed work', async () => {
  const isolated = await isolatedDatabase();
  try {
    const sql = await readFile(
      new URL('../ops/release-fingerprint.sql', import.meta.url),
      'utf8',
    );
    await isolated.container.copyContentToContainer([
      { content: sql, target: '/tmp/fingerprint.sql' },
    ]);
    const read = async () => {
      const result = await isolated.container.exec([
        'psql',
        '-X',
        '-qAt',
        '-v',
        'ON_ERROR_STOP=1',
        '-U',
        'test',
        '-d',
        'archkalinga_v14_test',
        '-f',
        '/tmp/fingerprint.sql',
      ]);
      expect(result.exitCode, result.output).toBe(0);
      return result.output.trim().split('\n');
    };
    const before = await read();
    expect(before).toHaveLength(41);
    expect(await read()).toEqual(before);
    const id = randomUUID();
    await isolated.source.query(
      "insert into users(id,email,display_name,password_hash) values($1,$2,'Release fixture','unused')",
      [id, `${id}@example.test`],
    );
    const after = await read();
    expect(after).toHaveLength(41);
    expect(
      after.filter((value, index) => value !== before[index]),
    ).toHaveLength(1);
    expect(after.find((value) => value.startsWith('users:'))).not.toEqual(
      before.find((value) => value.startsWith('users:')),
    );
  } finally {
    await isolated.close();
  }
});

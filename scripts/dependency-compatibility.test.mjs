import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { globSync } from '@nestjs/cli/lib/compiler/helpers/glob.js';

const require = createRequire(import.meta.url);
const {
  importClassesFromDirectories,
} = require('typeorm/util/DirectoryExportedClassesLoader.js');
const archiveFiles = require('archiver-utils/file.js');

test('patched glob dependencies preserve TypeORM discovery and Nest/archiver asset selection', async () => {
  const root = await mkdtemp(join(tmpdir(), 'archkalinga-dependencies-'));
  try {
    await mkdir(join(root, 'nested'));
    await writeFile(
      join(root, 'nested', 'entity.mjs'),
      'export class DependencyProbe {}',
    );
    await writeFile(
      join(root, 'nested', 'ignored.d.ts'),
      'declare class Ignored {}',
    );
    await writeFile(join(root, 'public.json'), '{}');
    await writeFile(join(root, 'nested', 'private.json'), '{}');
    const classes = await importClassesFromDirectories({ log() {} }, [
      join(root, '**/*'),
    ]);
    assert.deepEqual(
      classes.map((value) => value.name),
      ['DependencyProbe'],
    );
    assert.deepEqual(
      globSync(join(root, '**/*.json'), { ignore: join(root, 'nested/**') }),
      [join(root, 'public.json')],
    );
    assert.deepEqual(
      archiveFiles.expand({ cwd: root }, ['**/*.json', '!nested/**']),
      ['public.json'],
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { format, getFileInfo, resolveConfig } from 'prettier';
import { addCodeSpacing } from './code-spacing.mjs';

const check = process.argv.includes('--check');

const requested = process.argv
  .slice(2)
  .filter((argument) => argument !== '--check');

async function sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((entry) => {
      const path = join(directory, entry.name);
      return entry.isDirectory() ? sourceFiles(path) : [path];
    }),
  );
  return files.flat();
}

async function defaultFiles() {
  const roots = await readdir('.', { withFileTypes: true });
  return [
    ...(await sourceFiles('src')),
    ...(await sourceFiles('test')),
    ...(await sourceFiles('scripts')),
    ...(await sourceFiles('docs')),
    ...roots
      .filter((entry) => entry.isFile() && /\.(json|ts)$/.test(entry.name))
      .map((entry) => entry.name),
  ];
}

const files = requested.length ? requested : await defaultFiles();

let changed = 0;

for (const file of files) {
  const info = await getFileInfo(file);
  if (info.ignored || !info.inferredParser) continue;
  const original = await readFile(file, 'utf8');
  const config = await resolveConfig(file);
  const pretty = await format(original, { ...config, filepath: file });
  const formatted = /\.(ts|mjs)$/.test(file)
    ? addCodeSpacing(pretty, file)
    : pretty;
  if (original === formatted) continue;
  changed++;
  if (check) console.error(`Formatting needed: ${file}`);
  else await writeFile(file, formatted);
}

if (check && changed) process.exitCode = 1;

console.log(
  `Formatting: ${changed} file(s) ${check ? 'need changes' : 'updated'}.`,
);

import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { addCodeSpacing } from "./code-spacing.mjs";

const check = process.argv.includes("--check");

async function sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((entry) => {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) return sourceFiles(path);
      return /\.(ts|mjs)$/.test(entry.name) ? [path] : [];
    }),
  );
  return files.flat();
}

const roots = await readdir(".", { withFileTypes: true });

const files = [
  ...(await sourceFiles("src")),
  ...(await sourceFiles("test")),
  ...(await sourceFiles("scripts")),
  ...roots
    .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
    .map((entry) => entry.name),
];

let changed = 0;

for (const file of files) {
  const original = await readFile(file, "utf8");
  const formatted = addCodeSpacing(original, file);
  if (original === formatted) continue;
  changed++;
  if (check) console.error(`Missing blank-line spacing: ${file}`);
  else await writeFile(file, formatted);
}

if (check && changed) process.exitCode = 1;

console.log(
  `Blank-line spacing: ${changed} file(s) ${check ? "need changes" : "updated"}.`,
);

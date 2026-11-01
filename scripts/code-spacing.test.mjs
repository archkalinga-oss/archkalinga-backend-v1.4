import assert from 'node:assert/strict';
import { test } from 'node:test';
import { format } from 'prettier';
import ts from 'typescript';
import { addCodeSpacing } from './code-spacing.mjs';

async function formatted(text) {
  return addCodeSpacing(
    await format(text, { parser: 'typescript', singleQuote: true }),
  );
}

test('separates property decorators and adjacent fields without changing emitted behavior', async () => {
  const input = `export class TaskDependencyDto {
  @IsUUID() dependsOnTaskId!: string;
  // Preserve the dependency description.
  @IsIn(['FS', 'SS']) dependencyType?: 'FS' | 'SS';
  @IsInt() @Min(-10000) lagDays = 0;
}`;
  const output = await formatted(input);
  assert.match(output, /@IsUUID\(\)\n  dependsOnTaskId!: string;/);
  assert.match(output, /dependsOnTaskId!: string;\n\n  \/\/ Preserve/);
  assert.match(output, /@IsInt\(\)\n  @Min\(-10000\)\n  lagDays = 0;/);
  assert.equal(await formatted(output), output);
  const compile = (text) =>
    ts.transpileModule(text, {
      compilerOptions: {
        experimentalDecorators: true,
        target: ts.ScriptTarget.ES2023,
      },
    }).outputText;
  assert.equal(compile(output), compile(input));
});

test('preserves multiline decorators, constructor parameters, comments and literal content', async () => {
  const input = `export class Example {
  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsString() value = '@IsString() text';
  constructor(@Inject(TOKEN) private readonly dependency: Dependency) {}
  // Retain method comment.
  run() { return this.value; }
}`;
  const output = await formatted(input);
  assert.match(output, /value = '@IsString\(\) text';/);
  assert.match(
    output,
    /@Inject\(TOKEN\) private readonly dependency: Dependency/,
  );
  assert.match(output, /\/\/ Retain method comment\./);
  assert.equal(await formatted(output), output);
  assert.equal(
    ts.createSourceFile('example.ts', output, ts.ScriptTarget.Latest, true)
      .parseDiagnostics.length,
    0,
  );
});

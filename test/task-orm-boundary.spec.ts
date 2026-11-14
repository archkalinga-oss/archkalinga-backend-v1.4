import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { expect, it } from 'vitest';

it('keeps task persistence on TypeORM entities and query builders without raw SQL escape hatches', () => {
  const violations: string[] = [];
  const root = join(process.cwd(), 'src/tasks');
  for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
    if (!file.endsWith('.ts') || file.endsWith('.spec.ts')) continue;
    const source = ts.createSourceFile(
      file,
      readFileSync(join(root, file), 'utf8'),
      ts.ScriptTarget.Latest,
      true,
    );
    function visit(node: ts.Node): void {
      if (ts.isCallExpression(node)) {
        const callee = node.expression;
        if (
          (ts.isPropertyAccessExpression(callee) &&
            callee.name.text === 'query') ||
          (ts.isIdentifier(callee) && callee.text === 'queryRows')
        )
          violations.push(`${file}: raw query call`);
      }
      if (
        ts.isStringLiteralLike(node) &&
        /^\s*(select\b|insert\s+into\b|update\s+\w+\s+set\b|delete\s+from\b|with\s+recursive\b)/i.test(
          node.text,
        )
      )
        violations.push(`${file}: raw SQL statement`);
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  expect(violations).toEqual([]);
});

it('lets Nest construct injectable task services instead of manually constructing them in production helpers', () => {
  const root = join(process.cwd(), 'src/tasks');
  const sources = readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.spec.ts'))
    .map((file) =>
      ts.createSourceFile(
        file,
        readFileSync(join(root, file), 'utf8'),
        ts.ScriptTarget.Latest,
        true,
      ),
    );
  const injectable = new Set<string>();
  for (const source of sources)
    for (const node of source.statements)
      if (
        ts.isClassDeclaration(node) &&
        node.name &&
        (ts.getDecorators(node) ?? []).some(
          (decorator) =>
            ts.isCallExpression(decorator.expression) &&
            decorator.expression.expression.getText(source) === 'Injectable',
        )
      )
        injectable.add(node.name.text);
  const violations: string[] = [];
  for (const source of sources) {
    function visit(node: ts.Node): void {
      if (
        ts.isNewExpression(node) &&
        ts.isIdentifier(node.expression) &&
        injectable.has(node.expression.text)
      )
        violations.push(`${source.fileName}: ${node.expression.text}`);
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  expect(injectable.size).toBeGreaterThan(0);
  expect(violations).toEqual([]);
});

import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('keeps all retained API operations, resolves schema references and excludes import/dashboard contracts', () => {
  const contract: unknown = JSON.parse(
    readFileSync(new URL('../docs/openapi.json', import.meta.url), 'utf8'),
  );
  if (
    !contract ||
    typeof contract !== 'object' ||
    !('paths' in contract) ||
    !('components' in contract)
  )
    throw new Error('Invalid API contract');
  const root = contract as Record<string, unknown>;
  const paths = root.paths as Record<string, Record<string, unknown>>;
  expect(
    Object.values(paths).reduce(
      (count, item) => count + Object.keys(item).length,
      0,
    ),
  ).toBe(125);
  expect(Object.keys(paths).some((path) => path.includes('/import/'))).toBe(
    false,
  );
  const unresolved: string[] = [];
  function visit(value: unknown) {
    if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
      if (
        key === '$ref' &&
        typeof child === 'string' &&
        child.startsWith('#/')
      ) {
        let resolved: unknown = root;
        for (const part of child.slice(2).split('/'))
          resolved =
            resolved && typeof resolved === 'object'
              ? (resolved as Record<string, unknown>)[
                  part.replaceAll('~1', '/').replaceAll('~0', '~')
                ]
              : undefined;
        if (resolved === undefined) unresolved.push(child);
      }
      if (key === 'enum' && Array.isArray(child))
        expect(child).not.toContain('dashboard');
      visit(child);
    }
  }
  visit(contract);
  expect(unresolved).toEqual([]);
});

import { describe, expect, it } from 'vitest';
import {
  assertReparentAllowed,
  canManageTaskDefinition,
  replacementReportee,
  type ITaskHierarchyNode,
} from './hierarchy.js';

const root: ITaskHierarchyNode = {
  id: 'root',
  projectId: 'p',
  parentId: null,
  reporteeUserId: 'owner',
  stage: 'DONE',
};

const child: ITaskHierarchyNode = {
  id: 'child',
  projectId: 'p',
  parentId: 'root',
  reporteeUserId: 'reviewer',
  stage: 'TODO',
};

const tasks = new Map([
  [root.id, root],
  [child.id, child],
]);

describe('hierarchy and definition ownership', () => {
  it('rejects cycles, cross-project moves, and incomplete work beneath Done', () => {
    expect(() => assertReparentAllowed(root, child.id, tasks)).toThrow(
      'HIERARCHY_CYCLE',
    );
    expect(() =>
      assertReparentAllowed({ ...child, projectId: 'other' }, root.id, tasks),
    ).toThrow('CROSS_PROJECT_PARENT');
    expect(() => assertReparentAllowed(child, root.id, tasks)).toThrow(
      'REOPEN_COMPLETED_ANCESTOR_FIRST',
    );
    expect(() =>
      assertReparentAllowed({ ...child, stage: 'DONE' }, root.id, tasks),
    ).not.toThrow();
  });
  it('inherits replacement from the immediate parent, never removes root ownership', () => {
    expect(replacementReportee(child, root)).toBe('owner');
    expect(() => replacementReportee(root, null)).toThrow(
      'ROOT_REPORTEE_REMOVAL_FORBIDDEN',
    );
  });
  it('allows current and ancestor reportees to manage definitions without creator grants', () => {
    expect(canManageTaskDefinition('owner', true, child, tasks)).toBe(true);
    expect(canManageTaskDefinition('reviewer', true, child, tasks)).toBe(true);
    expect(canManageTaskDefinition('creator', true, child, tasks)).toBe(false);
    expect(canManageTaskDefinition('owner', false, child, tasks)).toBe(false);
  });
});

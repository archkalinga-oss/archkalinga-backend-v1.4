import { DomainError } from '../../../common/errors/domain-error.js';
import type {
  IChecklistActionActor,
  IChecklistExecutionState,
} from '../checklists/checklist-transitions.js';

import type { ITaskHierarchyNode } from '../../interfaces/task-hierarchy-node.interface.js';

export type { ITaskHierarchyNode } from '../../interfaces/task-hierarchy-node.interface.js';

export function assertReparentAllowed(
  task: ITaskHierarchyNode,
  parentId: string | null,
  tasks: ReadonlyMap<string, ITaskHierarchyNode>,
): void {
  const visited = new Set<string>([task.id]);
  let ancestorId = parentId;
  while (ancestorId !== null) {
    if (visited.has(ancestorId)) throw new DomainError('HIERARCHY_CYCLE');
    visited.add(ancestorId);
    const ancestor = tasks.get(ancestorId);
    if (!ancestor) throw new DomainError('PARENT_NOT_FOUND', 404);
    if (ancestor.projectId !== task.projectId)
      throw new DomainError('CROSS_PROJECT_PARENT');
    if (ancestor.stage === 'DONE' && task.stage !== 'DONE') {
      throw new DomainError('REOPEN_COMPLETED_ANCESTOR_FIRST');
    }
    ancestorId = ancestor.parentId;
  }
}

export function assertBranchAllowed(
  state: IChecklistExecutionState,
  actor: IChecklistActionActor,
  canCreateTask: boolean,
): void {
  if (!actor.activeMember || !actor.isAssignee || !canCreateTask) {
    throw new DomainError('BRANCH_AUTHORITY_REQUIRED', 403);
  }
  if (state.branchedTaskId) throw new DomainError('ALREADY_BRANCHED');
  if (state.stage === 'DONE') throw new DomainError('EXPLICIT_REOPEN_REQUIRED');
  if (state.stage === 'IN_REVIEW' || state.pendingAttemptId) {
    throw new DomainError('WITHDRAW_BEFORE_BRANCHING');
  }
}

export function replacementReportee(
  task: ITaskHierarchyNode,
  parent: ITaskHierarchyNode | null,
): string {
  if (task.parentId === null)
    throw new DomainError('ROOT_REPORTEE_REMOVAL_FORBIDDEN');
  if (
    !parent ||
    parent.id !== task.parentId ||
    parent.projectId !== task.projectId
  ) {
    throw new DomainError('VALID_IMMEDIATE_PARENT_REQUIRED');
  }
  return parent.reporteeUserId;
}

export function canManageTaskDefinition(
  actorId: string,
  activeMember: boolean,
  task: ITaskHierarchyNode,
  tasks: ReadonlyMap<string, ITaskHierarchyNode>,
): boolean {
  if (!activeMember) return false;
  let current: ITaskHierarchyNode | undefined = task;
  const visited = new Set<string>();
  while (current) {
    if (visited.has(current.id)) throw new DomainError('HIERARCHY_CYCLE');
    visited.add(current.id);
    if (current.projectId !== task.projectId)
      throw new DomainError('CROSS_PROJECT_PARENT');
    if (current.reporteeUserId === actorId) return true;
    if (current.parentId === null) return false;
    current = tasks.get(current.parentId);
    if (!current) throw new DomainError('PARENT_NOT_FOUND');
  }
  return false;
}

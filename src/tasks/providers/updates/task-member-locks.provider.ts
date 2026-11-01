import type { TaskMemberLocksOperations } from '../../interfaces/providers/task-member-locks.js';
import type { ValueProvider } from '@nestjs/common';
import { lockTaskMembers } from '../../services/updates/lock-task-members.js';

export const TASK_MEMBER_LOCKS = Symbol('TASK_MEMBER_LOCKS');

export const taskMemberLocks: TaskMemberLocksOperations = { lockTaskMembers };

export const taskMemberLocksProvider: ValueProvider<typeof taskMemberLocks> = {
  provide: TASK_MEMBER_LOCKS,
  useValue: taskMemberLocks,
};

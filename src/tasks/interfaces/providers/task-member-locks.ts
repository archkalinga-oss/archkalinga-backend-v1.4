import type { lockTaskMembers } from '../../services/updates/lock-task-members.js';

export interface TaskMemberLocksOperations {
  lockTaskMembers: typeof lockTaskMembers;
}

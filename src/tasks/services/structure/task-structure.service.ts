import { lockActorAndProject } from '../../helpers/transactions/lock-actor-and-project.js';
import type { ChecklistBranchingOperations } from '../../interfaces/providers/checklist-branching.js';
import type { TaskMemberLocksOperations } from '../../interfaces/providers/task-member-locks.js';
import type { TaskReopeningOperations } from '../../interfaces/providers/task-reopening.js';
import type { TaskStructureOperations } from '../../interfaces/providers/task-structure.js';
import { CHECKLIST_BRANCHING } from '../../providers/structure/checklist-branching.provider.js';
import { TASK_REOPENING } from '../../providers/structure/task-reopening.provider.js';
import { TASK_STRUCTURE } from '../../providers/structure/task-structure.provider.js';
import { TASK_MEMBER_LOCKS } from '../../providers/updates/task-member-locks.provider.js';

import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../../database/database.js';
import type {
  ClassifyTaskDto,
  MoveTaskDto,
} from '../../dtos/structure/task-structure.dto.js';

import type {
  BranchChecklistEntryDto,
  ReopenTaskDto,
} from '../../dtos/structure/task-structure.dto.js';

@Injectable()
export class TaskStructureService {
  constructor(
    private readonly database: Database,
    @Inject(TASK_MEMBER_LOCKS)
    private readonly taskMemberLocks: TaskMemberLocksOperations,
    @Inject(TASK_STRUCTURE)
    private readonly taskStructure: TaskStructureOperations,
    @Inject(TASK_REOPENING)
    private readonly taskReopening: TaskReopeningOperations,
    @Inject(CHECKLIST_BRANCHING)
    private readonly checklistBranching: ChecklistBranchingOperations,
  ) {}

  moveTask(
    projectId: string,
    taskId: string,
    userId: string,
    input: MoveTaskDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      await this.taskStructure.moveTask(
        manager,
        projectId,
        taskId,
        userId,
        input,
      );
      return { id: taskId };
    });
  }

  deleteEmptyTask(
    projectId: string,
    taskId: string,
    userId: string,
    expectedRevision: number,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      await this.taskStructure.deleteEmptyTask(
        manager,
        projectId,
        taskId,
        userId,
        expectedRevision,
      );
      return { id: taskId };
    });
  }

  inheritParentTaskReportee(
    projectId: string,
    taskId: string,
    userId: string,
    expectedRevision: number,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      await this.taskStructure.inheritParentTaskReportee(
        manager,
        projectId,
        taskId,
        userId,
        expectedRevision,
      );
      return { id: taskId };
    });
  }

  classifyTask(
    projectId: string,
    taskId: string,
    userId: string,
    input: ClassifyTaskDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      await this.taskStructure.classifyTask(
        manager,
        projectId,
        taskId,
        userId,
        input,
      );
      return { id: taskId };
    });
  }

  reopenTask(
    projectId: string,
    taskId: string,
    userId: string,
    input: ReopenTaskDto,
  ) {
    return this.database.transaction(async (manager) => {
      await lockActorAndProject(manager, projectId, userId);
      return this.taskReopening.reopenTask(
        manager,
        projectId,
        taskId,
        userId,
        input,
      );
    });
  }

  branchChecklistEntry(
    projectId: string,
    entryId: string,
    userId: string,
    input: BranchChecklistEntryDto,
  ) {
    return this.database.transaction(async (manager) => {
      await this.taskMemberLocks.lockTaskMembers(
        manager,
        projectId,
        userId,
        input.assigneeMembershipIds,
      );
      return this.checklistBranching.branchChecklistEntry(
        manager,
        projectId,
        entryId,
        userId,
        input,
      );
    });
  }
}

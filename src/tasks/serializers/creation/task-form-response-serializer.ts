// Explicit public allowlist for TaskEditWizardController_getTaskForm; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { TaskFormResponseBranchFromSerializer } from './task-form-response-branch-from-serializer.js';
import { TaskFormResponseTaskSerializer } from './task-form-response-task-serializer.js';
import { TaskFormResponseChecklistsItemSerializer } from './task-form-response-checklists-item-serializer.js';
import { TaskFormResponseChecklistsItemDeliverablesItemSerializer } from './task-form-response-checklists-item-deliverables-item-serializer.js';
import { TaskFormResponseDependenciesItemSerializer } from './task-form-response-dependencies-item-serializer.js';
import { TaskFormResponseTaskDependenciesItemSerializer } from './task-form-response-task-dependencies-item-serializer.js';

@Exclude()
export class TaskFormResponseSerializer {
  @Expose()
  taskId!: string;

  @Expose()
  expectedRevision!: number;

  @Expose()
  @Type(() => TaskFormResponseBranchFromSerializer)
  branchFrom?: TaskFormResponseBranchFromSerializer;

  @Expose()
  @Type(() => TaskFormResponseTaskSerializer)
  task!: TaskFormResponseTaskSerializer;

  @Expose()
  @Type(() => TaskFormResponseChecklistsItemSerializer)
  checklists!: Array<TaskFormResponseChecklistsItemSerializer>;

  @Expose()
  @Type(() => TaskFormResponseChecklistsItemDeliverablesItemSerializer)
  starterDocuments!: Array<TaskFormResponseChecklistsItemDeliverablesItemSerializer>;

  @Expose()
  @Type(() => TaskFormResponseDependenciesItemSerializer)
  dependencies!: Array<TaskFormResponseDependenciesItemSerializer>;

  @Expose()
  @Type(() => TaskFormResponseTaskDependenciesItemSerializer)
  taskDependencies!: Array<TaskFormResponseTaskDependenciesItemSerializer>;

  @Expose()
  relatedChangeRequestId!: null | string;

  @Expose()
  requiredForResolution!: boolean;
}

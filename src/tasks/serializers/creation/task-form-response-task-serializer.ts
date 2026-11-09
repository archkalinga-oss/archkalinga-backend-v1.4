// Explicit public allowlist for TaskEditWizardController_getTaskForm.properties.task; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { TaskResponseDescriptionSerializer } from '../tasks/task-response-description-serializer.js';

@Exclude()
export class TaskFormResponseTaskSerializer {
  @Expose()
  title!: string;

  @Expose()
  @Type(() => TaskResponseDescriptionSerializer)
  description!: string | TaskResponseDescriptionSerializer;

  @Expose()
  parentTaskId!: string | null;

  @Expose()
  rank!: number;

  @Expose()
  assigneeMembershipIds!: Array<string>;

  @Expose()
  reporteeMembershipId!: string;

  @Expose()
  taskTypeId!: string | null;

  @Expose()
  priorityId!: string | null;

  @Expose()
  severityId!: string | null;

  @Expose()
  labelIds!: Array<string>;

  @Expose()
  durationDays?: number;

  @Expose()
  earliestStartDate!: string | null;

  @Expose()
  manualStartDate!: string | null;

  @Expose()
  manualFinishDate!: string | null;
}

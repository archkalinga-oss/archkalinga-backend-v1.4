// Explicit public allowlist for TaskEditWizardController_getTaskForm.properties.taskDependencies.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class TaskFormResponseTaskDependenciesItemSerializer {
  @Expose()
  predecessorTaskId!: string;

  @Expose()
  type!: 'FS' | 'SS' | 'FF' | 'SF';

  @Expose()
  lagDays!: number;
}

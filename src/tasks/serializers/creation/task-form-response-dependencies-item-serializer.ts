// Explicit public allowlist for TaskEditWizardController_getTaskForm.properties.dependencies.items; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class TaskFormResponseDependenciesItemSerializer {
  @Expose()
  predecessor!: string;

  @Expose()
  successor!: string;

  @Expose()
  type!: 'FS' | 'SS' | 'FF' | 'SF';

  @Expose()
  lagDays!: number;
}

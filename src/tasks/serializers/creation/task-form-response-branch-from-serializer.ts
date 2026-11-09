// Explicit public allowlist for TaskEditWizardController_getTaskForm.properties.branchFrom; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class TaskFormResponseBranchFromSerializer {
  @Expose()
  checklistItemId!: string;

  @Expose()
  expectedRevision!: number;
}

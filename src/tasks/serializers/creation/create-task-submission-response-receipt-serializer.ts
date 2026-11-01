// Explicit public allowlist for TaskCreationController_createTask.properties.receipt; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';

@Exclude()
export class CreateTaskSubmissionResponseReceiptSerializer {
  @Expose()
  taskId!: string;

  @Expose()
  runId!: string;
}

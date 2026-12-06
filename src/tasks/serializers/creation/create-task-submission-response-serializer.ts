// Explicit public allowlist for TaskCreationController_createTask; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { CreateTaskSubmissionResponseReceiptSerializer } from './create-task-submission-response-receipt-serializer.js';
import { TaskResponseSerializer } from '../tasks/task-response-serializer.js';

@Exclude()
export class CreateTaskSubmissionResponseSerializer {
  @Expose()
  @Type(() => CreateTaskSubmissionResponseReceiptSerializer)
  receipt!: CreateTaskSubmissionResponseReceiptSerializer;

  @Expose()
  @Type(() => TaskResponseSerializer)
  current!: null | TaskResponseSerializer;

  @Expose()
  replayed!: boolean;
}

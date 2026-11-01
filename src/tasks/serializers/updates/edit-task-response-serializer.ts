// Explicit public allowlist for WorkController_edit; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { TaskResponseSerializer } from '../tasks/task-response-serializer.js';
import { EditTaskResponseReceiptVariant1Serializer } from './edit-task-response-receipt-variant1-serializer.js';
import { EditTaskResponseReceiptVariant2Serializer } from './edit-task-response-receipt-variant2-serializer.js';

@Exclude()
export class EditTaskResponseSerializer {
  @Expose()
  @Type(() => TaskResponseSerializer)
  current!: TaskResponseSerializer;

  @Expose()
  replayed!: boolean;

  @Expose()
  receipt!:
    | EditTaskResponseReceiptVariant1Serializer
    | EditTaskResponseReceiptVariant2Serializer;
}

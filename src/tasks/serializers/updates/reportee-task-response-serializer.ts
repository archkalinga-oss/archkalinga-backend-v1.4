// Explicit public allowlist for WorkController_reportee; regenerate only with reviewed contract changes.
import { Exclude, Expose } from 'class-transformer';
import { EditTaskResponseReceiptVariant1Serializer } from './edit-task-response-receipt-variant1-serializer.js';
import { EditTaskResponseReceiptVariant2Serializer } from './edit-task-response-receipt-variant2-serializer.js';

@Exclude()
export class ReporteeTaskResponseSerializer {
  @Expose()
  taskId!: string;

  @Expose()
  replayed!: boolean;

  @Expose()
  receipt!:
    | EditTaskResponseReceiptVariant1Serializer
    | EditTaskResponseReceiptVariant2Serializer;
}

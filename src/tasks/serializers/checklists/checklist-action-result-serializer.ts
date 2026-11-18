// Explicit public allowlist for WorkController_workflow.anyOf.0; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { ChecklistActionResultReceiptSerializer } from './checklist-action-result-receipt-serializer.js';
import { ChecklistActionResultCurrentSerializer } from './checklist-action-result-current-serializer.js';
import { TaskResponseChecklistItemProgressSerializer } from '../tasks/task-response-checklist-item-progress-serializer.js';

@Exclude()
export class ChecklistActionResultSerializer {
  @Expose()
  replayed!: boolean;

  @Expose()
  @Type(() => ChecklistActionResultReceiptSerializer)
  receipt!: ChecklistActionResultReceiptSerializer;

  @Expose()
  @Type(() => ChecklistActionResultCurrentSerializer)
  current!: ChecklistActionResultCurrentSerializer;

  @Expose()
  advisories!: Array<
    | 'UNFINISHED_PREDECESSOR'
    | 'BEFORE_PLANNED_START'
    | 'PLANNED_FINISH_PASSED'
    | 'DEADLINE_RISK'
  >;

  @Expose()
  @Type(() => TaskResponseChecklistItemProgressSerializer)
  taskProgress?: TaskResponseChecklistItemProgressSerializer;
}

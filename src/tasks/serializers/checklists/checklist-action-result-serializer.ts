// Explicit public allowlist for WorkController_workflow.anyOf.1; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { ChecklistActionReplayReceiptSerializer } from './checklist-action-replay-receipt-serializer.js';
import { ChecklistActionReplayCurrentSerializer } from './checklist-action-replay-current-serializer.js';
import { TaskResponseChecklistItemProgressSerializer } from '../tasks/task-response-checklist-item-progress-serializer.js';

@Exclude()
export class ChecklistActionResultSerializer {
  @Expose()
  advisories!: Array<
    | 'UNFINISHED_PREDECESSOR'
    | 'BEFORE_PLANNED_START'
    | 'PLANNED_FINISH_PASSED'
    | 'DEADLINE_RISK'
  >;

  @Expose()
  replayed!: boolean;

  @Expose()
  @Type(() => ChecklistActionReplayReceiptSerializer)
  receipt!: ChecklistActionReplayReceiptSerializer;

  @Expose()
  @Type(() => ChecklistActionReplayCurrentSerializer)
  current!: ChecklistActionReplayCurrentSerializer;

  @Expose()
  @Type(() => TaskResponseChecklistItemProgressSerializer)
  taskProgress?: TaskResponseChecklistItemProgressSerializer;
}

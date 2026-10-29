// Explicit public allowlist for WorkController_workflow.anyOf.0; regenerate only with reviewed contract changes.
import { Exclude, Expose, Type } from 'class-transformer';
import { ChecklistActionReplayReceiptSerializer } from './checklist-action-replay-receipt-serializer.js';
import { ChecklistActionReplayCurrentSerializer } from './checklist-action-replay-current-serializer.js';

@Exclude()
export class ChecklistActionReplaySerializer {
  @Expose()
  replayed!: boolean;

  @Expose()
  @Type(() => ChecklistActionReplayReceiptSerializer)
  receipt!: ChecklistActionReplayReceiptSerializer;

  @Expose()
  @Type(() => ChecklistActionReplayCurrentSerializer)
  current!: ChecklistActionReplayCurrentSerializer;

  @Expose()
  advisories!: Array<
    | 'UNFINISHED_PREDECESSOR'
    | 'BEFORE_PLANNED_START'
    | 'PLANNED_FINISH_PASSED'
    | 'DEADLINE_RISK'
  >;
}

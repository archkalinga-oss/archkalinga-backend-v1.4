import type { ChecklistStage } from '../enums/checklist-stage.js';

export interface IChecklistExecutionState {
  stage: ChecklistStage;
  statusId: string;
  branchedTaskId: string | null;
  pendingAttemptId: string | null;
  acceptedAttemptId: string | null;
}

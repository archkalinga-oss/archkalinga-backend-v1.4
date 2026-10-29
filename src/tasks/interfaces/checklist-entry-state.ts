import type { Stage } from './checklist-stage.js';

export interface ChecklistEntryState {
  stage: Stage;
  statusId: string;
  branchedTaskId: string | null;
  pendingAttemptId: string | null;
  acceptedAttemptId: string | null;
}

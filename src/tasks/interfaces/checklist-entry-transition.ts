import type { Stage } from "./checklist-stage.js";

export interface ChecklistEntryTransition {
  stage: Stage;
  statusId: string;
  attemptAction: "NONE" | "CREATE" | "ACCEPT" | "REJECT" | "WITHDRAW";
  reopenedAttemptId?: string;
}

import type { Stage } from "./checklist-stage.js";

export interface ProgressChecklistEntry {
  id: string;
  taskId: string;
  stage: Stage | null;
  branchedTaskId: string | null;
}

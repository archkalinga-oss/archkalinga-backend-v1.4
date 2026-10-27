import type { Stage } from "./checklist-stage.js";

export interface TaskProgress {
  stage: Stage;
  percent: number;
}

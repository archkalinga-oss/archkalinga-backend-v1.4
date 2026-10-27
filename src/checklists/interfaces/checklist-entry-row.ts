import type { Stage } from "../../tasks/rules/checklist-transitions.js";

export interface ChecklistEntryRow {
  id: string;
  task_id: string;
  project_id: string;
  revision: number;
  effective_stage: Stage;
  status_id: string;
  linked_child_task_id: string | null;
  rank: number;
}

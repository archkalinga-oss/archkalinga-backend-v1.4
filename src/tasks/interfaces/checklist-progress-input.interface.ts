import type { ChecklistStage } from '../enums/checklist-stage.js';

export interface IChecklistProgressInput {
  id: string;
  taskId: string;
  stage: ChecklistStage | null;
  branchedTaskId: string | null;
}

import type { ChecklistStage } from '../enums/checklist-stage.js';

export interface ITaskProgress {
  stage: ChecklistStage;
  percent: number;
}

import type { ChecklistStage } from '../enums/checklist-stage.js';

export interface IChecklistStatusRow {
  id: string;
  stage: ChecklistStage;
  canonical: boolean;
}

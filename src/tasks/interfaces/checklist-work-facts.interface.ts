import type { ChecklistStage } from '../enums/checklist-stage.js';

/** Work facts used by both execution policy and available-action explanations. */
export interface IChecklistWorkFacts {
  stage: ChecklistStage;
  isBranched: boolean;
  hasPendingAttempt: boolean;
  hasAcceptedAttempt: boolean;
}

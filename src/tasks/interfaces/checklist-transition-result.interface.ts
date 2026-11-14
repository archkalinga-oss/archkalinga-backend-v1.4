import type { ChecklistStage } from '../enums/checklist-stage.js';

export interface IChecklistTransitionResult {
  stage: ChecklistStage;
  statusId: string;
  attemptAction: 'NONE' | 'CREATE' | 'ACCEPT' | 'REJECT' | 'WITHDRAW';
  reopenedAttemptId?: string;
}

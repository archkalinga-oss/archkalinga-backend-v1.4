import type { IActiveChecklistStatus } from './active-checklist-status.interface.js';

export type ChecklistActionCommand =
  | { action: 'MOVE'; target: IActiveChecklistStatus }
  | { action: 'SUBMIT'; reviewStatusId: string }
  | { action: 'ACCEPT'; doneStatusId: string }
  | { action: 'REJECT' | 'WITHDRAW'; target: IActiveChecklistStatus }
  | { action: 'REOPEN'; inProgressStatusId: string };

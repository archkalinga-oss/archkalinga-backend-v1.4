import type { ChecklistActionCommand } from './checklist-action.js';

export interface IActionCapability {
  action: ChecklistActionCommand['action'] | 'PLACE';
  allowed: boolean;
  reason: string | null;
  requiredFields?: string[];
}

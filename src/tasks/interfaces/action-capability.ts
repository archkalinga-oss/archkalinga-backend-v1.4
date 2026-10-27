import type { ChecklistAction } from "./checklist-action.js";

export interface ActionCapability {
  action: ChecklistAction["action"] | "PLACE";
  allowed: boolean;
  reason: string | null;
}

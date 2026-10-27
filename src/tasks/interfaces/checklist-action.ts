import type { ActiveStatus } from "./active-status.js";

export type ChecklistAction =
  | { action: "MOVE"; target: ActiveStatus }
  | { action: "SUBMIT"; reviewStatusId: string }
  | { action: "ACCEPT"; doneStatusId: string }
  | { action: "REJECT" | "WITHDRAW"; target: ActiveStatus }
  | { action: "REOPEN"; inProgressStatusId: string };

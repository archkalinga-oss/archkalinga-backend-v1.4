export interface RequestResultScope {
  projectId: string;
  actorUserId: string;
  operationName: string;
  scope: "PROJECT" | "TASK" | "CHECKLIST";
  taskId?: string;
  checklistEntryId?: string;
  idempotencyKey: string;
}

export interface ActivityInput {
  actorUserId: string;
  eventType: string;
  resourceType: string;
  resourceId: string;
  workspaceId?: string;
  projectId?: string;
  taskId?: string;
  visibility?: "SECURITY" | "WORKSPACE" | "PROJECT" | "TASK";
  before?: unknown;
  after?: unknown;
  metadata?: Record<string, unknown>;
}

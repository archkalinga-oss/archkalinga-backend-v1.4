export interface DeliveryEvent {
  id: string;
  event_type: string;
  actor_user_id: string;
  resource_type: string;
  resource_id: string | null;
  task_id: string | null;
  project_id: string | null;
  workspace_id: string | null;
  visibility: string;
  before: unknown;
  after: unknown;
  metadata: Record<string, unknown>;
}

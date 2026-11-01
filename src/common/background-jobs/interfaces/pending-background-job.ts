export interface PendingBackgroundJob {
  id: string;
  event_type: string;
  payload: unknown;
  attempts: number;
  status: string;
}

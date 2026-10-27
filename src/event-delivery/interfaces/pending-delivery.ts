export interface PendingDelivery {
  id: string;
  event_type: string;
  payload: unknown;
  attempts: number;
  status: string;
}

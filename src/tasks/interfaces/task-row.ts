export interface TaskRow {
  id: string;
  project_id: string;
  parent_task_id: string | null;
  reportee_user_id: string;
  created_by_user_id: string;
  title: string;
  description: unknown;
  rank: number;
  revision: number;
  deleted_at: Date | null;
}

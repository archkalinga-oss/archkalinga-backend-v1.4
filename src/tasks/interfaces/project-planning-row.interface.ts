export interface IProjectPlanningRow {
  id: string;
  workspace_id: string;
  revision: number;
  schedule_input_revision: number;
  planned_start_date: string | null;
  required_finish_date: string | null;
  current_schedule_run_id: string | null;
}

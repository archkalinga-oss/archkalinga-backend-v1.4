export interface IGanttQueryRow {
  task_id: string | null;
  checklist_entry_id: string | null;
  task_title: string;
  checklist_title: string | null;
  early_start_date: string;
  early_finish_date: string;
  late_start_date: string;
  late_finish_date: string;
  total_float: string;
  free_float: string;
  critical: boolean;
}

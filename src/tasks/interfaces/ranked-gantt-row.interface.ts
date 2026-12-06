import type { IGanttQueryRow } from './gantt-query-row.interface.js';

export interface IRankedGanttRow {
  row: IGanttQueryRow;
  taskId: string;
  parentTaskId: string | null;
  taskRank: number;
  checklistRank: number | null;
}

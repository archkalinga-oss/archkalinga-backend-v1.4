import { expect, it } from 'vitest';
import { orderGanttRows } from '../src/tasks/rules/scheduling/order-gantt-rows.js';
import type { IRankedGanttRow } from '../src/tasks/interfaces/ranked-gantt-row.interface.js';

function item(
  id: string,
  taskId: string,
  taskRank: number,
  checklistRank: number | null,
  parentTaskId: string | null = null,
): IRankedGanttRow {
  return {
    taskId,
    taskRank,
    checklistRank,
    parentTaskId,
    row: {
      task_id: checklistRank === null ? id : null,
      checklist_entry_id: checklistRank === null ? null : id,
      task_title: taskId,
      checklist_title: checklistRank === null ? null : id,
      early_start_date: '2026-10-05',
      early_finish_date: '2026-10-06',
      late_start_date: '2026-10-05',
      late_finish_date: '2026-10-06',
      total_float: '0',
      free_float: '0',
      critical: true,
    },
  };
}

it('keeps tasks, ranked checklists and nested task groups in source order with UUID ties', () => {
  const input = [
    item('z', 'root', 0, 0),
    item('root', 'root', 0, null),
    item('b', 'root', 0, 1),
    item('a', 'root', 0, 1),
    item('nested', 'nested', 0, null, 'root'),
    item('nested-checklist', 'nested', 0, 0, 'root'),
    item('other', 'other', 1, null),
  ];
  expect(
    orderGanttRows(input).map((row) => row.task_id ?? row.checklist_entry_id),
  ).toEqual(['root', 'z', 'a', 'b', 'nested', 'nested-checklist', 'other']);
});

it('retains visible groups whose parent is hidden and bounds malformed cycles', () => {
  const input = [
    item('visible', 'visible', 0, null, 'hidden'),
    item('cycle-a', 'cycle-a', 1, null, 'cycle-b'),
    item('cycle-b', 'cycle-b', 1, null, 'cycle-a'),
  ];
  expect(orderGanttRows(input).map((row) => row.task_id)).toEqual([
    'visible',
    'cycle-a',
    'cycle-b',
  ]);
});

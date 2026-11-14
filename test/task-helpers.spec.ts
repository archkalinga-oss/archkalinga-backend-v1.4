import { expect, it } from 'vitest';
import { readSavedRequestId } from '../src/tasks/helpers/shared/read-saved-request-id.js';
import { orderedIdentityIds } from '../src/tasks/helpers/shared/ordered-identity-ids.js';
import { taskRecordDependencies } from '../src/tasks/helpers/tasks/task-record-dependencies.js';
import { validateTaskInputAliases } from '../src/tasks/rules/tasks/validate-task-input-aliases.js';
import { validateTaskManualSchedule } from '../src/tasks/rules/tasks/validate-task-manual-schedule.js';
import { scheduleResultResponse } from '../src/tasks/queries/scheduling/schedule-result-response.js';
import { TASK_UPDATE_NAMES } from '../src/tasks/constants/task-update-names.js';
import type { ILegacyTaskCreationInput } from '../src/tasks/interfaces/legacy-task-creation-input.interface.js';

const input: ILegacyTaskCreationInput = {
  title: 'Task',
  description: '',
  idempotencyKey: 'helper-fixture',
};

it('reads only string saved identities and preserves the caller-specific failure', () => {
  expect(
    readSavedRequestId({ taskId: 'public-id' }, 'taskId', 'Invalid task'),
  ).toBe('public-id');
  for (const value of [undefined, null, 1, {}, { taskId: 42 }])
    expect(() => readSavedRequestId(value, 'taskId', 'Invalid task')).toThrow(
      'Invalid task',
    );
});

it('deduplicates and sorts all identity groups before project locks', () => {
  expect(orderedIdentityIds('z', ['b', 'z'], ['a', 'b'])).toEqual([
    'a',
    'b',
    'z',
  ]);
});

it('preserves explicit dependency input and rejects ambiguous aliases', () => {
  expect(
    taskRecordDependencies({ ...input, dependencyIds: ['predecessor'] }),
  ).toEqual([
    { dependsOnTaskId: 'predecessor', dependencyType: 'FF', lagDays: 0 },
  ]);
  expect(
    taskRecordDependencies({
      ...input,
      dependencyIds: ['predecessor'],
      dependencies: [],
    }),
  ).toEqual([]);
  expect(() =>
    validateTaskInputAliases({
      ...input,
      assignedMembers: [],
      assigneeMembershipIds: [],
    }),
  ).toThrow('AMBIGUOUS_ASSIGNEES');
  expect(() =>
    validateTaskInputAliases({ ...input, dependencyIds: [], dependencies: [] }),
  ).toThrow('AMBIGUOUS_DEPENDENCIES');
});

it('requires consistent manual schedule intent, dates and reason', () => {
  for (const fields of [
    { plannedStartDate: '2026-11-01' },
    { isManuallyScheduled: true },
    { manualScheduleReason: 'No dates' },
    {
      isManuallyScheduled: true,
      plannedStartDate: '2026-11-03',
      plannedEndDate: '2026-11-01',
      manualScheduleReason: 'Reversed',
    },
  ])
    expect(() => validateTaskManualSchedule({ ...input, ...fields })).toThrow(
      'INVALID_MANUAL_SCHEDULE',
    );
  expect(() =>
    validateTaskManualSchedule({
      ...input,
      isManuallyScheduled: true,
      plannedStartDate: '2026-11-01',
      manualScheduleReason: 'Reviewed',
    }),
  ).not.toThrow();
});

it('maps schedule fields while keeping restricted explanations private', () => {
  const row = {
    early_start_date: '2026-11-01',
    checklist_entry_id: 'entry',
    explanation: { hiddenPredecessor: 'secret' },
  };
  expect(scheduleResultResponse(row, false)).toEqual({
    earlyStartDate: '2026-11-01',
    checklistItemId: 'entry',
    explanation: { drivingDependenciesRestricted: true },
  });
  expect(scheduleResultResponse(row, true).explanation).toEqual(
    row.explanation,
  );
});

it('preserves the immutable request and activity vocabulary for updates', () => {
  expect(TASK_UPDATE_NAMES['UPDATE_TASK']).toEqual({
    request: 'TASK_EDIT',
    event: 'TASK_UPDATED',
  });
  expect(TASK_UPDATE_NAMES['ASSIGN_TASK']).toEqual({
    request: 'TASK_ASSIGN',
    event: 'TASK_ASSIGNED',
  });
  expect(TASK_UPDATE_NAMES['CHANGE_REPORTEE']).toEqual({
    request: 'TASK_REPORTEE',
    event: 'TASK_REPORTEE_CHANGED',
  });
  expect(TASK_UPDATE_NAMES['ADD_CHECKLIST_ITEM']).toEqual({
    request: 'CHECKLIST_ADD',
    event: 'CHECKLIST_CREATED',
  });
});

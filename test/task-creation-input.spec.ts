import { expect, it } from 'vitest';
import type { ILegacyTaskCreationInput } from '../src/tasks/interfaces/legacy-task-creation-input.interface.js';
import { buildLegacyTaskRetryPayload } from '../src/tasks/rules/tasks/build-legacy-task-retry-payload.js';
import { normalizeTaskRecordInput } from '../src/tasks/rules/tasks/normalize-task-record-input.js';

const base: ILegacyTaskCreationInput = {
  title: 'Task',
  description: '',
  idempotencyKey: 'request-key',
};

it('normalizes legacy dependency selectors once while retaining FF shorthand and FS explicit defaults', () => {
  expect(
    normalizeTaskRecordInput({ ...base, dependencyIds: ['first'] })
      .dependencies,
  ).toEqual([{ predecessorTaskId: 'first', type: 'FF', lagDays: 0 }]);
  expect(
    normalizeTaskRecordInput({
      ...base,
      dependencies: [{ dependsOnTaskId: 'second' }],
    }).dependencies,
  ).toEqual([{ predecessorTaskId: 'second', type: 'FS', lagDays: 0 }]);
});

it('maps planned dates to canonical manual fields without changing the compatibility request snapshot', () => {
  const input = {
    ...base,
    plannedStartDate: '2026-11-13',
    plannedEndDate: '2026-11-16',
    isManuallyScheduled: true,
    manualScheduleReason: 'Owner plan',
    assignedMembers: [{ userId: 'actor' }],
    dependencyIds: ['previous'],
  };
  const before = structuredClone(input);
  const request = buildLegacyTaskRetryPayload(input, ['actor']);
  const result = normalizeTaskRecordInput(input);
  expect(result).toMatchObject({
    manualStartDate: input.plannedStartDate,
    manualFinishDate: input.plannedEndDate,
  });
  for (const alias of [
    'plannedStartDate',
    'plannedEndDate',
    'assignedMembers',
    'dependencyIds',
    'idempotencyKey',
  ])
    expect(result).not.toHaveProperty(alias);
  expect(input).toEqual(before);
  expect(buildLegacyTaskRetryPayload(input, ['actor'])).toEqual(request);
  expect(request).toMatchObject({
    plannedStartDate: input.plannedStartDate,
    dependencyIds: ['previous'],
    assigneeUserIds: ['actor'],
  });
});

it('does not silently reinterpret manual fields that legacy creation did not persist', () => {
  expect(
    normalizeTaskRecordInput({ ...base, manualStartDate: '2026-11-13' })
      .manualStartDate,
  ).toBeNull();
});

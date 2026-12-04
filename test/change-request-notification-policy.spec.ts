import { expect, it } from 'vitest';
import {
  changeRequestEmailEvents,
  isInboxEvent,
  requiresWorkflowEmail,
} from '../src/notifications/rules/inbox-policy.js';

it.each(changeRequestEmailEvents)(
  'queues inbox and email delivery for %s',
  (eventType) => {
    expect(isInboxEvent({ eventType, visibility: 'TASK' })).toBe(true);
    expect(requiresWorkflowEmail(eventType)).toBe(true);
  },
);

it('keeps messages inbox-only and does not email obsolete or unrelated events', () => {
  expect(
    isInboxEvent({
      eventType: 'CHANGE_REQUEST_MESSAGE_ADDED',
      visibility: 'TASK',
    }),
  ).toBe(true);
  for (const event of [
    'CHANGE_REQUEST_MESSAGE_ADDED',
    'CHANGE_REQUEST_RESOLVE',
    'TASK_UPDATED',
  ])
    expect(requiresWorkflowEmail(event)).toBe(false);
});

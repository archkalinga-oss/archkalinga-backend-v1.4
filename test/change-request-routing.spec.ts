import { expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { advanceRequestRoute } from '../src/change-requests/rules/advance-request-route.js';

it('returns through existing levels and never mutates historical route snapshots', () => {
  const route = [
    { taskId: randomUUID(), userId: randomUUID() },
    { taskId: randomUUID(), userId: randomUUID() },
  ];
  const original = structuredClone(route);
  expect(advanceRequestRoute(route, 1, 'PROPOSE_RESOLUTION', null)).toEqual({
    route,
    currentLevel: 0,
  });
  expect(advanceRequestRoute(route, 0, 'PASS_DOWN', null).currentLevel).toBe(
    -1,
  );
  expect(advanceRequestRoute(route, -1, 'RETURN', null).currentLevel).toBe(0);
  expect(advanceRequestRoute(route, 0, 'ESCALATE', null).route).toHaveLength(2);
  const replacement = randomUUID();
  expect(
    advanceRequestRoute(route, 0, 'TRANSFER', null, replacement).route[0]
      ?.userId,
  ).toBe(replacement);
  expect(route).toEqual(original);
  expect(() => advanceRequestRoute(route, 1, 'ESCALATE', null)).toThrow(
    'ROOT_REQUEST_CANNOT_ESCALATE',
  );
});

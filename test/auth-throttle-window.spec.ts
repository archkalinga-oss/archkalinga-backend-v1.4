import { Reflector } from '@nestjs/core';
import { expect, it } from 'vitest';
import { LoginThrottleGuard } from '../src/users/guards/login-throttle.guard.js';

it('reports the remaining fixed window and accepts requests when it expires', () => {
  const guard = new LoginThrottleGuard(new Reflector());
  const policy = { limit: 1, windowSeconds: 60 };
  guard.check('client', 1000, policy);
  for (const [now, retryAfterSeconds] of [
    [1001, 60],
    [30001, 31],
    [60999, 1],
  ])
    expect(() => guard.check('client', now, policy)).toThrow(
      expect.objectContaining({
        code: 'TOO_MANY_AUTH_REQUESTS',
        status: 429,
        retryAfterSeconds,
      }),
    );
  expect(() => guard.check('other-client', 30001, policy)).not.toThrow();
  expect(() => guard.check('client', 61000, policy)).not.toThrow();
});

it('retains the default shared twenty-request budget and stricter explicit policies', () => {
  const guard = new LoginThrottleGuard(new Reflector());
  for (let i = 0; i < 20; i++) guard.check('client', 1000);
  expect(() => guard.check('client', 1000)).toThrow('TOO_MANY_AUTH_REQUESTS');
  for (let i = 0; i < 3; i++)
    guard.check('route:client', 1000, { limit: 3, windowSeconds: 60 });
  expect(() =>
    guard.check('route:client', 1000, { limit: 3, windowSeconds: 60 }),
  ).toThrow('TOO_MANY_AUTH_REQUESTS');
});

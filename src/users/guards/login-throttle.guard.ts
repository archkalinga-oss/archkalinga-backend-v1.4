import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { RateLimitError } from '../../common/errors/rate-limit-error.js';
import { TOO_MANY_AUTH_REQUESTS } from '../constants/error.ts';
import { ThrottlePolicyOptions } from '../interfaces/throttle-policy-options.interface.ts';
import { Reflector } from '@nestjs/core';
import { THROTTLE_POLICY_KEY } from '../constants/keys.ts';

const DEFAULT_POLICY: ThrottlePolicyOptions = {
  limit: 20,
  windowSeconds: 60,
};

/** Bounded per-instance IP throttle supplements durable account lockout. One API instance is supported. */
@Injectable()
export class LoginThrottleGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  private readonly windows = new Map<
    string,
    { count: number; expiresAt: number }
  >();

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const ip = request.ip ?? request.socket.remoteAddress ?? 'unknown';

    const now = Date.now();

    const policy = this.reflector.getAllAndOverride<ThrottlePolicyOptions>(
      THROTTLE_POLICY_KEY,
      [context.getHandler(), context.getClass()],
    );
    // shared limit
    this.check(ip, now);
    if (policy) {
      const route = `${context.getClass().name}.${context.getHandler().name}`;

      this.check(`route:${route}:${ip}`, now, policy);
    }
    return true;
  }

  check(
    key: string,
    now = Date.now(),
    policy: ThrottlePolicyOptions = DEFAULT_POLICY,
  ): void {
    const existing = this.windows.get(key);
    if (existing && existing.expiresAt > now) {
      if (existing.count >= policy.limit)
        throw new RateLimitError(
          TOO_MANY_AUTH_REQUESTS,
          remainingSeconds(existing.expiresAt, now),
        );
      existing.count += 1;
      return;
    }
    if (this.windows.size >= 10000) {
      for (const [key, window] of this.windows)
        if (window.expiresAt <= now) this.windows.delete(key);
      if (this.windows.size >= 10000)
        throw new RateLimitError(
          TOO_MANY_AUTH_REQUESTS,
          remainingSeconds(
            Math.min(
              ...[...this.windows.values()].map((window) => window.expiresAt),
            ),
            now,
          ),
        );
    }
    this.windows.set(key, {
      count: 1,
      expiresAt: now + policy.windowSeconds * 1000,
    });
  }
}

function remainingSeconds(expiresAt: number, now: number): number {
  return Math.max(1, Math.ceil((expiresAt - now) / 1000));
}

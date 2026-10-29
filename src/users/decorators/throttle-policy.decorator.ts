import { SetMetadata } from '@nestjs/common';
import { INVALID_THROTTLE_POLICY } from '../constants/error.ts';
import { ThrottlePolicyOptions } from '../interfaces/throttle-policy-options.interface.ts';
import { THROTTLE_POLICY_KEY } from '../constants/keys.ts';

export function ThrottlePolicy(policy: ThrottlePolicyOptions) {
  if (
    !Number.isSafeInteger(policy.limit) ||
    policy.limit < 1 ||
    !Number.isSafeInteger(policy.windowSeconds) ||
    policy.windowSeconds < 1 ||
    policy.windowSeconds > 86400
  ) {
    throw new Error(INVALID_THROTTLE_POLICY);
  }

  return SetMetadata(THROTTLE_POLICY_KEY, { ...policy });
}

import { DomainError, requireFound } from '../../common/errors/domain-error.js';
import type { RequestRouteLevel } from '../interfaces/request-route-level.js';
import type { RequestAction } from '../workflows/change-request.workflow.js';

/** Pure routing; authorization and current membership are checked by the coordinator. */
export function advanceRequestRoute(
  previous: readonly RequestRouteLevel[],
  previousLevel: number,
  action: RequestAction,
  next: RequestRouteLevel | null,
  transferUserId?: string,
) {
  const route = previous.map((level) => ({ ...level }));
  let currentLevel = previousLevel;
  if (action === 'ESCALATE' || action === 'RETURN') {
    if (currentLevel < route.length - 1) currentLevel++;
    else {
      if (!next) throw new DomainError('ROOT_REQUEST_CANNOT_ESCALATE');
      route.push({ ...next });
      currentLevel++;
    }
  }
  if (action === 'PROPOSE_RESOLUTION' || action === 'PASS_DOWN') currentLevel--;
  if (action === 'TRANSFER') {
    const level = requireFound(route[currentLevel]);
    route[currentLevel] = {
      taskId: level.taskId,
      userId: requireFound(transferUserId),
    };
  }
  if (action === 'REOPEN') currentLevel = 0;
  if (action === 'CLOSE') currentLevel = -1;
  return { route, currentLevel };
}

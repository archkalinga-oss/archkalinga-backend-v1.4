import type { RequestResultScope } from '../../common/request-deduplication/interfaces/request-result-scope.js';

export function documentRequestScope(
  projectId: string,
  actorUserId: string,
  operationName: string,
  idempotencyKey: string,
): RequestResultScope {
  return {
    projectId,
    actorUserId,
    operationName,
    scope: 'PROJECT',
    idempotencyKey,
  };
}

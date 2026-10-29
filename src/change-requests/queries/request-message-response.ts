import { requireFound } from '../../common/errors/domain-error.js';
import type { ChangeRequestThreadMessage } from '../entities/change-request-thread-message.entity.js';

export function requestMessageResponse(message: ChangeRequestThreadMessage) {
  return {
    id: message.id,
    projectId: requireFound(message.project).id,
    changeRequestId: requireFound(message.changeRequest).id,
    authorUserId: requireFound(message.author).id,
    body: message.body,
    deletedAt: message.deletedAt,
    revision: message.revision,
    updatedAt: message.updatedAt,
    createdAt: message.createdAt,
  };
}

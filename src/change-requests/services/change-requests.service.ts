import { createLockTargets } from '../queries/create-lock-targets.js';
import { lockIdentity } from '../../database/locks.js';
import { actionLockTargets } from '../queries/action-lock-targets.js';
import { DomainError } from '../../common/errors/domain-error.js';
import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { Database } from '../../database/database.js';
import { lockProject } from '../../database/query.js';
import { createChangeRequest } from './create-change-request.js';
import { applyChangeRequestAction } from './apply-change-request-action.js';
import {
  addChangeRequestMessage,
  updateChangeRequestMessage,
} from './request-messages.js';
import {
  getChangeRequest,
  listChangeRequests,
  listChangeRequestMessages,
  getChangeRequestImpactMap,
} from '../queries/change-request-queries.js';
import type {
  CreateChangeRequestDto,
  ChangeRequestActionDto,
  AddRequestMessageDto,
  EditRequestMessageDto,
  ChangeRequestListDto,
} from '../dtos/change-request.dto.js';

@Injectable()
export class ChangeRequestsService {
  constructor(private readonly db: Database) {}

  transaction<T>(
    projectId: string,
    userIds: string[],
    operation: (manager: EntityManager) => Promise<T>,
  ) {
    return this.db.transaction(async (manager) => {
      for (const id of [...new Set(userIds)].sort())
        await lockIdentity(manager, id);
      await lockProject(manager, projectId);
      return operation(manager);
    });
  }

  create(
    userId: string,
    projectId: string,
    taskId: string,
    input: CreateChangeRequestDto,
  ) {
    return this.db.transaction(async (manager) => {
      const targets = new Set([
        userId,
        ...(await createLockTargets(manager, projectId, taskId, userId)),
      ]);
      for (const target of [...targets].sort())
        await lockIdentity(manager, target);
      await lockProject(manager, projectId);
      const current = await createLockTargets(
        manager,
        projectId,
        taskId,
        userId,
      );
      if (current.some((target) => !targets.has(target)))
        throw new DomainError('AUTHORIZATION_CHANGED_RETRY');
      return createChangeRequest(manager, projectId, taskId, userId, input);
    });
  }

  action(
    userId: string,
    projectId: string,
    id: string,
    input: ChangeRequestActionDto,
  ) {
    return this.db.transaction(async (manager) => {
      const targets = new Set([
        userId,
        ...(await actionLockTargets(manager, projectId, id, input)),
      ]);
      for (const target of [...targets].sort())
        await lockIdentity(manager, target);
      await lockProject(manager, projectId);
      // A concurrent task move/reportee change may alter escalation authority without changing the request revision.
      const currentTargets = await actionLockTargets(
        manager,
        projectId,
        id,
        input,
      );
      if (currentTargets.some((target) => !targets.has(target)))
        throw new DomainError('AUTHORIZATION_CHANGED_RETRY');
      return applyChangeRequestAction(manager, projectId, id, userId, input);
    });
  }

  get(userId: string, projectId: string, id: string) {
    return this.transaction(projectId, [userId], (manager) =>
      getChangeRequest(manager, projectId, id, userId),
    );
  }

  list(userId: string, projectId: string, input: ChangeRequestListDto) {
    return this.transaction(projectId, [userId], (manager) =>
      listChangeRequests(manager, projectId, userId, input),
    );
  }

  impactMap(userId: string, projectId: string, id: string) {
    return this.transaction(projectId, [userId], (manager) =>
      getChangeRequestImpactMap(manager, projectId, id, userId),
    );
  }

  messages(
    userId: string,
    projectId: string,
    id: string,
    input: ChangeRequestListDto,
  ) {
    return this.transaction(projectId, [userId], (manager) =>
      listChangeRequestMessages(manager, projectId, id, userId, input),
    );
  }

  async addMessage(
    userId: string,
    projectId: string,
    id: string,
    input: AddRequestMessageDto,
  ) {
    return (
      await this.transaction(projectId, [userId], (manager) =>
        addChangeRequestMessage(manager, projectId, id, userId, input),
      )
    ).result;
  }

  editMessage(
    userId: string,
    projectId: string,
    id: string,
    messageId: string,
    input: EditRequestMessageDto,
  ) {
    return this.transaction(projectId, [userId], (manager) =>
      updateChangeRequestMessage(
        manager,
        projectId,
        id,
        messageId,
        userId,
        input,
      ),
    );
  }
}

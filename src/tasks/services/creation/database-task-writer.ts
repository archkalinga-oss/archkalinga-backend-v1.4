import { Injectable } from '@nestjs/common';
import { EntityManager, In } from 'typeorm';
import {
  DomainError,
  requireFound,
} from '../../../common/errors/domain-error.ts';
import { ProjectStatus } from '../../../projects/entities/project-status.entity.ts';
import { Checklist } from '../../entities/checklist.entity.ts';
import { TaskAssignee } from '../../entities/task-assignee.entity.ts';
import { TaskDependency } from '../../entities/task-dependency.entity.ts';
import { Task } from '../../entities/task.entity.ts';
import { taskRecordDependencies } from '../../helpers/creation/task-record-dependencies.js';
import type { TaskRecordInput } from '../../interfaces/task-record-input.js';
import { ITaskWriteInput } from '../../interfaces/task-write-input.interface.ts';
import { ITaskWrite } from '../../interfaces/task-writer.interface.ts';
import { taskUserReferences } from '../../queries/shared/task-user-references.ts';
import { createTaskRecord } from './create-task-record.ts';

@Injectable()
export class DatabaseTaskWriter implements ITaskWrite {
  async createTask(
    manager: EntityManager,
    command: ITaskWriteInput,
  ): Promise<Task> {
    const task = await createTaskRecord(
      manager,
      command.projectId,
      command.actorUserId,
      command.input,
    );

    await this.assignMembers(manager, task, command.assigneeUserIds);

    await this.createChecklist(manager, task, command.input);

    await this.createDependencies(manager, task, command.input);

    return task;
  }

  private async assignMembers(
    manager: EntityManager,
    task: Task,
    userIds: readonly string[],
  ): Promise<void> {
    const project = requireFound(task.project);
    const assignees = await taskUserReferences(manager, [...userIds]);

    for (const userId of userIds) {
      const user = requireFound(assignees.get(userId));

      await manager.insert(TaskAssignee, {
        project: { pkid: project.pkid },
        task: { pkid: task.pkid },
        user: { pkid: user.pkid },
      });
    }
  }

  private async createChecklist(
    manager: EntityManager,
    task: Task,
    input: TaskRecordInput,
  ): Promise<void> {
    const project = requireFound(task.project);

    const todo = requireFound(
      await manager.findOneBy(ProjectStatus, {
        project: { id: project.id },
        canonical: true,
        stage: 'TODO',
      }),
    );

    const checklist = input.checklist ?? [];

    const ranks = checklist.map((entry, index) => entry.orderIndex ?? index);

    if (new Set(ranks).size !== ranks.length) {
      throw new DomainError('DUPLICATE_CHECKLIST_ORDER');
    }

    for (const [index, entry] of checklist.entries()) {
      await manager.insert(Checklist, {
        project: { pkid: project.pkid },
        task: { pkid: task.pkid },
        title: entry.title,
        description: entry.description,
        rank: entry.orderIndex ?? index,
        status: { pkid: todo.pkid },
        effectiveStage: 'TODO',
      });
    }
  }

  private async createDependencies(
    manager: EntityManager,
    task: Task,
    input: TaskRecordInput,
  ): Promise<void> {
    const project = requireFound(task.project);

    const dependencies = taskRecordDependencies(input);

    const predecessorIds = dependencies.map((edge) => edge.dependsOnTaskId);

    const predecessors = predecessorIds.length
      ? await manager.find(Task, {
          select: { id: true, pkid: true },
          where: {
            id: In(predecessorIds),
            project: { pkid: project.pkid },
          },
        })
      : [];

    const predecessorsById = new Map(
      predecessors.map((predecessor) => [predecessor.id, predecessor]),
    );

    for (const edge of dependencies) {
      const predecessor = requireFound(
        predecessorsById.get(edge.dependsOnTaskId),
      );

      await manager.insert(TaskDependency, {
        project: { pkid: project.pkid },
        predecessor: { pkid: predecessor.pkid },
        successor: { pkid: task.pkid },
        type: edge.dependencyType ?? 'FS',
        lagDays: String(edge.lagDays ?? 0),
      });
    }
  }
}

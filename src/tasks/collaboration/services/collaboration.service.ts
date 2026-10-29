import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { Database } from '../../../database/database.js';
import { lockProject } from '../../../database/query.js';
import {
  addTaskComment,
  updateTaskComment,
  listTaskComments,
} from './task-comments.js';
import {
  getProjectView,
  searchTasks,
  getProjectDependencies,
  listProjectActivity,
} from '../queries/project-views.js';
import type {
  AddTaskCommentDto,
  UpdateTaskCommentDto,
  ProjectViewDto,
  TaskSearchDto,
  CollaborationPageDto,
} from '../dtos/collaboration.dto.js';

@Injectable()
export class CollaborationService {
  constructor(private readonly db: Database) {}

  private transaction<T>(
    projectId: string,
    userId: string,
    operation: (manager: EntityManager) => Promise<T>,
  ) {
    return this.db.transaction(async (manager) => {
      await manager.query(
        'select id from users_uuid_rows where id=$1 for update',
        [userId],
      );
      await lockProject(manager, projectId);
      return operation(manager);
    });
  }

  view(
    projectId: string,
    userId: string,
    kind: 'tree' | 'board',
    input: ProjectViewDto,
  ) {
    return this.transaction(projectId, userId, (manager) =>
      getProjectView(manager, projectId, userId, kind, input),
    );
  }

  search(projectId: string, userId: string, input: TaskSearchDto) {
    return this.transaction(projectId, userId, (manager) =>
      searchTasks(manager, projectId, userId, input),
    );
  }

  dependencies(projectId: string, userId: string) {
    return this.transaction(projectId, userId, (manager) =>
      getProjectDependencies(manager, projectId, userId),
    );
  }

  activity(projectId: string, userId: string, input: CollaborationPageDto) {
    return this.transaction(projectId, userId, (manager) =>
      listProjectActivity(manager, projectId, userId, input),
    );
  }

  comments(
    projectId: string,
    taskId: string,
    userId: string,
    input: CollaborationPageDto,
  ) {
    return this.transaction(projectId, userId, (manager) =>
      listTaskComments(manager, projectId, taskId, userId, input),
    );
  }

  addComment(
    projectId: string,
    taskId: string,
    userId: string,
    input: AddTaskCommentDto,
  ) {
    return this.transaction(projectId, userId, (manager) =>
      addTaskComment(manager, projectId, taskId, userId, input),
    );
  }

  editComment(
    projectId: string,
    taskId: string,
    id: string,
    userId: string,
    input: UpdateTaskCommentDto,
  ) {
    return this.transaction(projectId, userId, (manager) =>
      updateTaskComment(manager, projectId, taskId, id, userId, input),
    );
  }
}

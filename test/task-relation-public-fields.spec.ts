import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { Task } from '../src/tasks/entities/task.entity.js';
import { TaskComment } from '../src/tasks/entities/task-comment.entity.js';
import { User } from '../src/users/entities/user.entity.js';
import { Project } from '../src/projects/entities/project.entity.js';
import { publicTaskFields } from '../src/tasks/queries/tasks/public-task-fields.js';
import { publicTaskCommentFields } from '../src/tasks/queries/comments/public-task-comment-fields.js';

describe('relation-centered task response projections', () => {
  it('uses resolved relation UUIDs and excludes poisoned duplicate fields and private users', () => {
    const user = Object.assign(new User(), {
      pkid: 53,
      id: randomUUID(),
      passwordHash: 'private-hash',
      newPrivateField: 'private-future-field',
    });
    const project = Object.assign(new Project(), {
      pkid: 25,
      id: randomUUID(),
    });
    const task = Object.assign(new Task(), {
      pkid: 42,
      id: randomUUID(),
      project,
      reportee: user,
      createdBy: user,
      projectId: 'untrusted-shadow',
      reporteeUserId: 'untrusted-shadow',
      newPrivateField: 'private-future-field',
    });
    const output = publicTaskFields(task);
    expect(output.projectId).toBe(project.id);
    expect(output.reporteeUserId).toBe(user.id);
    expect(output.parentTaskId).toBeNull();
    expect(output.taskTypeId).toBeNull();
    expect(JSON.stringify(output)).not.toMatch(
      /pkid|passwordHash|private-|reportee"|createdBy"|untrusted-shadow/,
    );
    const comment = Object.assign(new TaskComment(), {
      pkid: 99,
      id: randomUUID(),
      project,
      task,
      author: user,
      body: 'Public comment',
    });
    expect(publicTaskCommentFields(comment)).toMatchObject({
      projectId: project.id,
      taskId: task.id,
      authorUserId: user.id,
      parentCommentId: null,
      body: 'Public comment',
    });
    expect(JSON.stringify(publicTaskCommentFields(comment))).not.toMatch(
      /pkid|passwordHash|private-/,
    );
  });

  it('requires the selected relation instead of falling back to a scalar shadow', () => {
    const task = Object.assign(new Task(), {
      id: randomUUID(),
      projectId: randomUUID(),
    });
    expect(() => publicTaskFields(task)).toThrow();
  });
});

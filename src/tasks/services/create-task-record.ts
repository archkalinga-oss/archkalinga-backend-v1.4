import type { EntityManager } from "typeorm";
import { Task } from "../entities/task.entity.js";
import { Project } from "../../projects/entities/project.entity.js";
import { User } from "../../users/entities/user.entity.js";
import { ProjectTaskType } from "../../projects/entities/project-task-type.entity.js";
import { ProjectPriority } from "../../projects/entities/project-priority.entity.js";
import { ProjectSeverity } from "../../projects/entities/project-severity.entity.js";
import { requireFound } from "../../common/errors/domain-error.js";
import { findTaskByPublicId } from "../queries/task-entities.js";
import type { CreateTaskDto } from "../dtos/create-task.dto.js";

/** Domain validation precedes this persistence step in createTask's transaction. */
export async function createTaskRecord(
  manager: EntityManager,
  projectId: string,
  userId: string,
  input: CreateTaskDto,
): Promise<Task> {
  const task = new Task();
  task.project = requireFound(
    await manager.findOne(Project, {
      select: { id: true, pkid: true },
      where: { id: projectId },
    }),
  );
  const actor = requireFound(
    await manager.findOne(User, {
      select: { id: true, pkid: true },
      where: { id: userId },
    }),
  );
  task.reportee = actor;
  task.createdBy = actor;
  task.parentTask = input.parentTaskId
    ? requireFound(
        await findTaskByPublicId(manager, projectId, input.parentTaskId),
      )
    : null;
  task.taskType = input.taskTypeId
    ? requireFound(
        await manager.findOneBy(ProjectTaskType, {
          id: input.taskTypeId,
          project: { id: projectId },
        }),
      )
    : null;
  task.priority = input.priorityId
    ? requireFound(
        await manager.findOneBy(ProjectPriority, {
          id: input.priorityId,
          project: { id: projectId },
        }),
      )
    : null;
  task.severity = input.severityId
    ? requireFound(
        await manager.findOneBy(ProjectSeverity, {
          id: input.severityId,
          project: { id: projectId },
        }),
      )
    : null;
  task.title = input.title;
  task.description = input.description;
  task.durationDays =
    input.durationDays === undefined ? null : String(input.durationDays);
  task.manualStartDate = input.plannedStartDate ?? null;
  task.manualFinishDate = input.plannedEndDate ?? null;
  await manager.save(task);
  return requireFound(await findTaskByPublicId(manager, projectId, task.id));
}

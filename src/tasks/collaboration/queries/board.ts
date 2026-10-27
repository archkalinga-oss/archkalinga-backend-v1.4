import {
  publicChecklistEntryFields,
  checklistEntryResponseRelations,
} from "../../../checklists/queries/public-checklist-entry-fields.js";
import { In, IsNull, type EntityManager } from "typeorm";
import type { Task } from "../../entities/task.entity.js";
import { TaskAssignee } from "../../entities/task-assignee.entity.js";
import { ChecklistEntry } from "../../../checklists/entities/checklist-entry.entity.js";
import { ChecklistSubmission } from "../../../checklists/entities/checklist-submission.entity.js";
import { ProjectMembership } from "../../../projects/entities/project-membership.entity.js";
import { boardCapabilities } from "../../rules/board-capabilities.js";
import { executionAdvisories } from "../../../scheduling/queries/execution-advisories.js";
import type { Stage } from "../../rules/checklist-transitions.js";
import type { loadProjectProgress } from "../../queries/calculate-project-progress.js";
import type { ProjectViewDto } from "../dtos/collaboration.dto.js";

export async function checklistBoard(
  manager: EntityManager,
  projectId: string,
  userId: string,
  visible: Task[],
  progress: Awaited<ReturnType<typeof loadProjectProgress>>,
  input: ProjectViewDto,
) {
  const ids = visible.map((task) => task.id);
  const all = ids.length
    ? (
        await manager.find(ChecklistEntry, {
          ...checklistEntryResponseRelations,
          where: {
            project: { id: projectId },
            task: { id: In(ids) },
            deletedAt: IsNull(),
          },
          order: { rank: "ASC", id: "ASC" },
        })
      ).filter(
        (entry) =>
          !(entry.linkedChildTask?.id ?? null) &&
          (!input.stage || entry.effectiveStage === input.stage) &&
          (!input.statusId || (entry.status?.id ?? null) === input.statusId) &&
          (!input.search ||
            entry.title.toLowerCase().includes(input.search.toLowerCase())),
      )
    : [];
  const page = all.slice(input.offset, input.offset + input.limit);
  const assignments = await manager.find(TaskAssignee, {
    relations: { task: true, user: true },
    select: { task: { id: true, pkid: true }, user: { id: true, pkid: true } },
    where: { project: { id: projectId } },
  });
  const memberships = await manager.find(ProjectMembership, {
    relations: { user: true },
    select: { user: { id: true, pkid: true } },
    where: { project: { id: projectId } },
  });
  const submissions = page.length
    ? await manager.find(ChecklistSubmission, {
        relations: { checklistEntry: true },
        select: { checklistEntry: { id: true, pkid: true } },
        where: {
          checklistEntry: { id: In(page.map((entry) => entry.id)) },
        },
      })
    : [];
  const advisories = await executionAdvisories(manager, projectId, progress);
  return {
    cardKind: "CHECKLIST",
    total: all.length,
    hasMore: input.offset + input.limit < all.length,
    nextOffset:
      input.offset + input.limit < all.length
        ? input.offset + input.limit
        : null,
    items: page.map((entry) => {
      const task = visible.find((task) => task.id === entry.task!.id)!;
      const attempts = submissions.filter(
        (submission) => submission.checklistEntry!.id === entry.id,
      );
      const assigneeUserIds = assignments
        .filter((row) => row.task!.id === task.id)
        .map((row) => row.user!.id);
      return {
        ...publicChecklistEntryFields(entry),
        cardKind: "CHECKLIST",
        task: {
          id: task.id,
          title: task.title,
          reporteeMembershipId:
            memberships.find((member) => member.user!.id === task.reportee!.id)
              ?.id ?? null,
          reporteeUserId: task.reportee!.id,
          assigneeUserIds,
          assigneeMembershipIds: assigneeUserIds.flatMap(
            (id) =>
              memberships.find((member) => member.user!.id === id)?.id ?? [],
          ),
        },
        advisories: advisories.get(entry.id) ?? [],
        capabilities: boardCapabilities(
          {
            stage: entry.effectiveStage as Stage,
            statusId: entry.status?.id ?? "",
            branchedTaskId: null,
            pendingAttemptId: attempts.some(
              (attempt) => attempt.outcome === "PENDING",
            )
              ? "pending"
              : null,
            acceptedAttemptId: attempts.some(
              (attempt) => attempt.outcome === "ACCEPTED",
            )
              ? "accepted"
              : null,
          },
          {
            activeMember: true,
            isAssignee: assigneeUserIds.includes(userId),
            isReportee: task.reportee!.id === userId,
          },
        ),
      };
    }),
  };
}

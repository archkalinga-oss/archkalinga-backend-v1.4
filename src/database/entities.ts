import { User } from "../users/entities/user.entity.js";
import { UserSession } from "../users/entities/user-session.entity.js";
import { Workspace } from "../workspaces/entities/workspace.entity.js";
import { WorkspaceRole } from "../workspaces/entities/workspace-role.entity.js";
import { WorkspaceMember } from "../workspaces/entities/workspace-member.entity.js";
import { WorkspaceInvite } from "../workspaces/entities/workspace-invite.entity.js";
import { Project } from "../projects/entities/project.entity.js";
import { ProjectRole } from "../projects/entities/project-role.entity.js";
import { ProjectMembership } from "../projects/entities/project-membership.entity.js";
import { ProjectInvite } from "../projects/entities/project-invite.entity.js";
import { ProjectStatus } from "../projects/entities/project-status.entity.js";
import { ProjectTaskType } from "../projects/entities/project-task-type.entity.js";
import { ProjectPriority } from "../projects/entities/project-priority.entity.js";
import { ProjectSeverity } from "../projects/entities/project-severity.entity.js";
import { ProjectLabel } from "../projects/entities/project-label.entity.js";
import { Task } from "../tasks/entities/task.entity.js";
import { TaskAssignee } from "../tasks/entities/task-assignee.entity.js";
import { TaskLabel } from "../tasks/entities/task-label.entity.js";
import { ChecklistEntry } from "../checklists/entities/checklist-entry.entity.js";
import { TaskDependency } from "../scheduling/entities/task-dependency.entity.js";
import { ChecklistDependency } from "../scheduling/entities/checklist-dependency.entity.js";
import { TaskComment } from "../tasks/entities/task-comment.entity.js";
import { TaskDocument } from "../documents/entities/task-document.entity.js";
import { TaskDocumentRevision } from "../documents/entities/task-document-revision.entity.js";
import { TaskDocumentAttachment } from "../documents/entities/task-document-attachment.entity.js";
import { ChecklistSubmission } from "../checklists/entities/checklist-submission.entity.js";
import { ChecklistSubmissionEvidence } from "../checklists/entities/checklist-submission-evidence.entity.js";
import { ChecklistReviewNote } from "../checklists/entities/checklist-review-note.entity.js";
import { ChangeRequest } from "../change-requests/entities/change-request.entity.js";
import { ChangeRequestDocument } from "../change-requests/entities/change-request-document.entity.js";
import { ChangeRequestThreadMessage } from "../change-requests/entities/change-request-thread-message.entity.js";
import { ChangeRequestMessageAttachment } from "../change-requests/entities/change-request-message-attachment.entity.js";
import { ChangeRequestReview } from "../change-requests/entities/change-request-review.entity.js";
import { ProjectCalendar } from "../scheduling/entities/project-calendar.entity.js";
import { ProjectCalendarException } from "../scheduling/entities/project-calendar-exception.entity.js";
import { TaskScheduleCalculationRun } from "../scheduling/entities/task-schedule-calculation-run.entity.js";
import { ScheduleResult } from "../scheduling/entities/schedule-result.entity.js";
import { SavedRequestResult } from "../request-retries/entities/saved-request-result.entity.js";
import { AuditEvent } from "../activity/entities/audit-event.entity.js";
import { EventDelivery } from "../event-delivery/entities/event-delivery.entity.js";
import { Notification } from "../notifications/entities/notification.entity.js";

export const applicationEntities = [
  User,
  UserSession,
  Workspace,
  WorkspaceRole,
  WorkspaceMember,
  WorkspaceInvite,
  Project,
  ProjectRole,
  ProjectMembership,
  ProjectInvite,
  ProjectStatus,
  ProjectTaskType,
  ProjectPriority,
  ProjectSeverity,
  ProjectLabel,
  Task,
  TaskAssignee,
  TaskLabel,
  ChecklistEntry,
  TaskDependency,
  ChecklistDependency,
  TaskComment,
  TaskDocument,
  TaskDocumentRevision,
  TaskDocumentAttachment,
  ChecklistSubmission,
  ChecklistSubmissionEvidence,
  ChecklistReviewNote,
  ChangeRequest,
  ChangeRequestDocument,
  ChangeRequestThreadMessage,
  ChangeRequestMessageAttachment,
  ChangeRequestReview,
  ProjectCalendar,
  ProjectCalendarException,
  TaskScheduleCalculationRun,
  ScheduleResult,
  SavedRequestResult,
  AuditEvent,
  EventDelivery,
  Notification,
] as const;

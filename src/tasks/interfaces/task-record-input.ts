import type { TaskDetailsDto } from '../dtos/shared/task-details.dto.js';

/** Internal task-row input; HTTP creation accepts only TaskSubmissionDto. */
export interface TaskRecordInput extends TaskDetailsDto {
  assignedMembers?: Array<{ userId: string }>;
  checklist?: Array<{
    title: string;
    description: string;
    orderIndex?: number;
  }>;
  taskTypeId?: string | null;
  priorityId?: string | null;
  severityId?: string | null;
  isManuallyScheduled?: boolean;
  plannedStartDate?: string | null;
  plannedEndDate?: string | null;
  manualScheduleReason?: string | null;
  dependencyIds?: string[];
  dependencies?: Array<{
    dependsOnTaskId: string;
    dependencyType?: 'FS' | 'SS' | 'FF' | 'SF';
    lagDays?: number;
  }>;
  idempotencyKey: string;
}

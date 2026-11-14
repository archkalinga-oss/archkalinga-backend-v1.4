import type { TaskDetailsDto } from '../dtos/shared/task-details.dto.js';

/** Legacy internal creation boundary for existing callers/retry fingerprints. Persistence uses ITaskPersistenceInput. */
export interface ILegacyTaskCreationInput extends TaskDetailsDto {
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

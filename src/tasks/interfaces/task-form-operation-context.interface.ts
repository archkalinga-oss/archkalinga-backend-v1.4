import type { RequestResultScope } from '../../common/request-deduplication/interfaces/request-result-scope.js';
import type { ITaskDocumentSourceReference } from './task-document-source-reference.interface.js';

/** Data shared by authorization, replay and completion; no operation callbacks. */
export interface ITaskFormOperationContext {
  scope: RequestResultScope;
  eventType: 'TASK_SUBMISSION_CREATED' | 'TASK_SUBMISSION_EDITED';
  taskSelections: {
    assigneeUserIds?: string[];
    assigneeMembershipIds?: string[];
    reporteeMembershipId?: string;
    manualScheduleReason?: string;
  };
  starterDocuments: ITaskDocumentSourceReference[];
}

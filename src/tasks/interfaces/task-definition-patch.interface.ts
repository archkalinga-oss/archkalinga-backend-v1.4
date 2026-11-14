import type { JsonValue } from '../../database/interfaces/json-value.js';

/** TaskDocumentEditInput fields only; structure, assignment and reportee changes have separate owners. */
export interface ITaskDefinitionPatch {
  title?: string;
  description?: JsonValue;
  rank?: number;
  durationDays?: number;
  earliestStartDate?: string | null;
  manualStartDate?: string | null;
  manualFinishDate?: string | null;
  taskTypeId?: string | null;
  priorityId?: string | null;
  severityId?: string | null;
  labelIds?: string[];
}

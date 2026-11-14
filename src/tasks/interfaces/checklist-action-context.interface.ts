import type { RequestResultScope } from '../../common/request-deduplication/interfaces/request-result-scope.js';
import type { ChecklistActionDto } from '../dtos/checklists/checklist-action.dto.js';
import type { IChecklistSnapshot } from './checklist-snapshot.interface.js';

export interface IChecklistActionContext {
  projectId: string;
  entryId: string;
  userId: string;
  input: ChecklistActionDto;
  entry: IChecklistSnapshot;
  scope: RequestResultScope;
}

import type { ChecklistStage } from '../enums/checklist-stage.js';

export interface ITaskHierarchyNode {
  id: string;
  projectId: string;
  parentId: string | null;
  reporteeUserId: string;
  stage: ChecklistStage;
}

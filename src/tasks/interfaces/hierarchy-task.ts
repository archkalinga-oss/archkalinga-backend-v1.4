import type { Stage } from "./checklist-stage.js";

export interface HierarchyTask {
  id: string;
  projectId: string;
  parentId: string | null;
  reporteeUserId: string;
  stage: Stage;
}

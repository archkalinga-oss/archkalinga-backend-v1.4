import type { Stage } from '../../tasks/interfaces/checklist-stage.js';

export interface StatusRow {
  id: string;
  stage: Stage;
  canonical: boolean;
}

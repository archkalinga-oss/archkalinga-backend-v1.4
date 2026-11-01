import type { Stage } from './checklist-stage.js';

export interface StatusRow {
  id: string;
  stage: Stage;
  canonical: boolean;
}

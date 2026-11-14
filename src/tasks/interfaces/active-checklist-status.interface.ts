import type { ActiveStage } from './active-stage.js';

export interface IActiveChecklistStatus {
  id: string;
  stage: ActiveStage;
  custom: boolean;
}

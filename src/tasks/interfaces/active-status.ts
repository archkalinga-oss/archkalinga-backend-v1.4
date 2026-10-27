import type { ActiveStage } from "./active-stage.js";

export interface ActiveStatus {
  id: string;
  stage: ActiveStage;
  custom: boolean;
}

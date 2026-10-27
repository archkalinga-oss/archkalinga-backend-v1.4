import type { TaskProgress } from "./task-progress.js";

export interface ProjectProgress {
  tasks: ReadonlyMap<string, TaskProgress>;
  projectPercent: number;
}

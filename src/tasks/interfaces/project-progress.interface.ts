import type { ITaskProgress } from './task-progress.interface.js';

export interface IProjectProgress {
  tasks: ReadonlyMap<string, ITaskProgress>;
  projectPercent: number;
}

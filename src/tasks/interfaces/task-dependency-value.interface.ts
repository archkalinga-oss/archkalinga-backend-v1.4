export interface ITaskDependencyValue {
  predecessorTaskId: string;
  type: string;
  lagDays?: number;
}

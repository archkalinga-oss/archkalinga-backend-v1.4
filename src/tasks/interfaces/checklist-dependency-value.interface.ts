export interface IChecklistDependencyValue {
  predecessor: string;
  successor: string;
  type: string;
  lagDays?: number;
}

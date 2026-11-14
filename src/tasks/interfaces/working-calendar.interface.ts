export interface IWorkingCalendar {
  timezone: string;
  hoursPerDay?: number;
  workingWeekdays: number[];
  exceptions: { date: string; working: boolean }[];
}

import { DomainError } from '../../../common/errors/domain-error.js';
import type { IWorkingCalendar } from './types.js';

const DAY = 86_400_000;

const MAX_DAYS = 36_600;

export function parseCalendarDate(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new DomainError('INVALID_CALENDAR_DATE', 400);
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  if (
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10) !== value
  ) {
    throw new DomainError('INVALID_CALENDAR_DATE', 400);
  }
  return timestamp;
}

function format(timestamp: number): string {
  const value = new Date(timestamp).toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new DomainError('CALENDAR_HORIZON_EXCEEDED', 422);
  return value;
}

/** UTC is used only as a date ordinal; planned dates never represent instants. */
export function createWorkingCalendar(
  calendar: IWorkingCalendar,
  startDate: string,
) {
  try {
    new Intl.DateTimeFormat('en', { timeZone: calendar.timezone });
  } catch {
    throw new DomainError('INVALID_TIMEZONE', 400);
  }
  if (
    calendar.hoursPerDay !== undefined &&
    (!Number.isFinite(calendar.hoursPerDay) ||
      calendar.hoursPerDay <= 0 ||
      calendar.hoursPerDay > 24)
  ) {
    throw new DomainError('INVALID_HOURS_PER_DAY', 400);
  }
  if (calendar.exceptions.length > 3660 || calendar.workingWeekdays.length > 7)
    throw new DomainError('CALENDAR_INPUT_LIMIT', 422);
  const weekdays = new Set(calendar.workingWeekdays);
  if (
    !weekdays.size ||
    [...weekdays].some((day) => !Number.isInteger(day) || day < 0 || day > 6)
  ) {
    throw new DomainError('INVALID_WORKING_WEEK', 400);
  }
  const exceptions = new Map<number, boolean>();
  for (const exception of calendar.exceptions) {
    const day = parseCalendarDate(exception.date);
    if (exceptions.has(day))
      throw new DomainError('DUPLICATE_CALENDAR_EXCEPTION', 400);
    exceptions.set(day, exception.working);
  }
  const working = (day: number): boolean =>
    exceptions.get(day) ?? weekdays.has(new Date(day).getUTCDay());
  function normalize(timestamp: number): number {
    let day = timestamp;
    for (let count = 0; count < MAX_DAYS; count++, day += DAY)
      if (working(day)) return day;
    throw new DomainError('CALENDAR_HORIZON_EXCEEDED', 422);
  }
  const origin = normalize(parseCalendarDate(startDate));
  const dates = new Map<number, number>([[0, origin]]);
  const indices = new Map<number, number>([[origin, 0]]);
  let lowest = 0;
  let highest = 0;
  function dateAt(index: number): string {
    if (!Number.isInteger(index) || Math.abs(index) > MAX_DAYS)
      throw new DomainError('SCHEDULE_HORIZON_EXCEEDED', 422);
    const cached = dates.get(index);
    if (cached !== undefined) return format(cached);
    const direction = index < lowest ? -1 : 1;
    let offset = direction < 0 ? lowest : highest;
    let day = dates.get(offset) ?? origin;
    while (offset !== index) {
      day += direction * DAY;
      if (Math.abs(day - origin) / DAY > MAX_DAYS)
        throw new DomainError('CALENDAR_HORIZON_EXCEEDED', 422);
      if (working(day)) {
        offset += direction;
        dates.set(offset, day);
        indices.set(day, offset);
      }
    }
    if (direction < 0) lowest = offset;
    else highest = offset;
    return format(day);
  }
  function indexOf(value: string): number {
    const target = normalize(parseCalendarDate(value));
    if (Math.abs(target - origin) / DAY > MAX_DAYS)
      throw new DomainError('CALENDAR_HORIZON_EXCEEDED', 422);
    const cached = indices.get(target);
    if (cached !== undefined) return cached;
    const direction = target < origin ? -1 : 1;
    while (!indices.has(target))
      dateAt(direction < 0 ? lowest - 1 : highest + 1);
    return indices.get(target) ?? 0;
  }
  return { dateAt, indexOf };
}

import type { DayKey } from './types';

export const RIYADH_TIME_ZONE = 'Asia/Riyadh';

/** Week order used across the dashboard (Saturday first). */
export const WEEK_ORDER: DayKey[] = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'];

const DAY_BY_UTC_INDEX: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Returns today's date (YYYY-MM-DD) in Asia/Riyadh regardless of browser timezone. */
export function todayRiyadh(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: RIYADH_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((part) => part.type === 'year')?.value ?? '1970';
  const month = parts.find((part) => part.type === 'month')?.value ?? '01';
  const day = parts.find((part) => part.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/** Asia/Riyadh is UTC+03:00 year-round (no daylight saving). */
const RIYADH_UTC_OFFSET = '+03:00';

/** Splits an ISO UTC timestamp into Riyadh calendar date (YYYY-MM-DD) and HH:mm. */
export function riyadhDateAndTimeFromIso(iso: string): { date: string; time: string } {
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime())) return { date: '', time: '' };
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: RIYADH_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return {
    date: `${pick('year')}-${pick('month')}-${pick('day')}`,
    time: `${pick('hour')}:${pick('minute')}`,
  };
}

/** Converts a Riyadh date + HH:mm into an ISO UTC timestamp for the engine. */
export function isoFromRiyadhDateTime(date: string, time: string): string {
  return new Date(`${date}T${time}:00${RIYADH_UTC_OFFSET}`).toISOString();
}

/** Riyadh calendar date (YYYY-MM-DD) for an ISO timestamp. */
export function riyadhDateFromIso(iso: string): string {
  return riyadhDateAndTimeFromIso(iso).date;
}

/** Whole calendar days from `fromDate` to `toDate` (can be negative). */
export function daysBetweenDates(fromDate: string, toDate: string): number {
  const from = dateToUtc(fromDate).getTime();
  const to = dateToUtc(toDate).getTime();
  return Math.round((to - from) / 86_400_000);
}

export function isValidDateString(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isValidTimeString(value: string): boolean {
  return TIME_PATTERN.test(value);
}

/** UTC-noon Date for pure calendar math; avoids local DST/timezone drift. */
function dateToUtc(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

function utcToDateStr(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(dateStr: string, days: number): string {
  const date = dateToUtc(dateStr);
  date.setUTCDate(date.getUTCDate() + days);
  return utcToDateStr(date);
}

export function addMonths(dateStr: string, months: number): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const targetMonthIndex = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(targetMonthIndex / 12);
  const targetMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0, 12)).getUTCDate();
  const clampedDay = Math.min(day, lastDay);
  return utcToDateStr(new Date(Date.UTC(targetYear, targetMonth, clampedDay, 12)));
}

export function weekdayOfDate(dateStr: string): DayKey {
  return DAY_BY_UTC_INDEX[dateToUtc(dateStr).getUTCDay()];
}

export function isDateInRange(dateStr: string, startDate: string, endDate: string): boolean {
  return dateStr >= startDate && dateStr <= endDate;
}

export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export function minutesToTime(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/** Number of nights between check-in and check-out (check-out day is not a night). */
export function nightsBetween(checkIn: string, checkOut: string): number {
  if (!isValidDateString(checkIn) || !isValidDateString(checkOut)) return 0;
  return Math.max(0, daysBetweenDates(checkIn, checkOut));
}

/** Every stay night in [checkIn, checkOut): checkIn, checkIn+1, …, checkOut-1. */
export function stayNights(checkIn: string, checkOut: string): string[] {
  const count = nightsBetween(checkIn, checkOut);
  if (count <= 0) return [];
  return Array.from({ length: count }, (_, index) => addDays(checkIn, index));
}

/** Half-open date ranges [aStart, aEnd) and [bStart, bEnd) share at least one night. */
export function dateRangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/** Next `count` calendar dates starting at `startDate` (inclusive). */
export function nextDates(startDate: string, count: number): string[] {
  return Array.from({ length: Math.max(0, count) }, (_, index) => addDays(startDate, index));
}

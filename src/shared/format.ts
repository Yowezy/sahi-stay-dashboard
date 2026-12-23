import { riyadhDateAndTimeFromIso, weekdayOfDate } from '../data/time';
import type { DayKey } from '../data/types';

export const WEEKDAY_AR: Record<DayKey, string> = {
  sat: 'السبت',
  sun: 'الأحد',
  mon: 'الاثنين',
  tue: 'الثلاثاء',
  wed: 'الأربعاء',
  thu: 'الخميس',
  fri: 'الجمعة',
};

const MONTHS_AR = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

interface DateFormatOptions {
  weekday?: boolean;
  year?: boolean;
}

/** Formats YYYY-MM-DD as Arabic Gregorian date, e.g. «الجمعة 18 ديسمبر 2026». */
export function formatDateAr(dateStr: string, options: DateFormatOptions = {}): string {
  const { weekday = true, year = true } = options;
  const [yearNum, monthNum, dayNum] = dateStr.split('-').map(Number);
  const month = MONTHS_AR[monthNum - 1] ?? '';
  const parts: string[] = [];
  if (weekday) parts.push(WEEKDAY_AR[weekdayOfDate(dateStr)]);
  parts.push(String(dayNum), month);
  if (year) parts.push(String(yearNum));
  return parts.join(' ');
}

export function formatShortDateAr(dateStr: string): string {
  return formatDateAr(dateStr, { weekday: false, year: false });
}

export function formatDateRangeAr(startDate: string, endDate: string): string {
  if (startDate === endDate) return formatDateAr(startDate, { weekday: false });
  const [, startMonth, startDay] = startDate.split('-').map(Number);
  const [endYear, endMonth, endDay] = endDate.split('-').map(Number);
  const startMonthName = MONTHS_AR[startMonth - 1] ?? '';
  const endMonthName = MONTHS_AR[endMonth - 1] ?? '';
  if (startMonth === endMonth) {
    return `${startDay} – ${endDay} ${endMonthName} ${endYear}`;
  }
  return `${startDay} ${startMonthName} – ${endDay} ${endMonthName} ${endYear}`;
}

/** Formats HH:mm (24h) as Arabic 12-hour time, e.g. «2:30 م». */
export function formatTimeAr(time: string): string {
  const [hourStr, minuteStr] = time.split(':');
  const hour = Number(hourStr);
  const minute = Number(minuteStr);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return time;
  const suffix = hour >= 12 ? 'م' : 'ص';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

/** Shared locale so every dashboard number renders Latin digits 0-9. */
export const NUMBER_LOCALE = 'ar-SA-u-nu-latn';

const numberFormatter = new Intl.NumberFormat(NUMBER_LOCALE);

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

/** SAR amount with Latin digits, e.g. «840 ر.س». */
export function formatSar(amount: number): string {
  return `${formatNumber(amount)} ر.س`;
}

export function formatPricePerNight(price: number): string {
  return `${formatSar(price)} / ليلة`;
}

/** Arabic nights count with correct dual/plural, Latin digits. */
export function formatNights(nights: number): string {
  if (nights === 1) return 'ليلة واحدة';
  if (nights === 2) return 'ليلتان';
  if (nights >= 3 && nights <= 10) return `${formatNumber(nights)} ليالٍ`;
  return `${formatNumber(nights)} ليلة`;
}

export function formatBookingRange(checkIn: string, checkOut: string): string {
  return formatDateRangeAr(checkIn, checkOut);
}

/** Formats an ISO instant in Asia/Riyadh using Latin digits. */
export function formatDateTimeAr(iso: string | null | undefined): string {
  if (!iso) return '';
  const { date, time } = riyadhDateAndTimeFromIso(iso);
  if (!date || !time) return '';
  return `${formatDateAr(date)}، ${formatTimeAr(time)}`;
}

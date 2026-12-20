import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  dateRangesOverlap,
  daysBetweenDates,
  isDateInRange,
  isValidDateString,
  isValidTimeString,
  isoFromRiyadhDateTime,
  minutesToTime,
  nextDates,
  nightsBetween,
  riyadhDateAndTimeFromIso,
  riyadhDateFromIso,
  stayNights,
  timeToMinutes,
  todayRiyadh,
  weekdayOfDate,
} from './time';

describe('Riyadh time helpers', () => {
  it('computes today in Asia/Riyadh regardless of UTC date', () => {
    expect(todayRiyadh(new Date('2026-12-18T21:30:00.000Z'))).toBe('2026-12-19');
    expect(todayRiyadh(new Date('2026-12-18T20:59:59.000Z'))).toBe('2026-12-18');
  });

  it('splits ISO timestamps into Riyadh date and 24h time', () => {
    expect(riyadhDateAndTimeFromIso('2026-12-19T07:05:00.000Z')).toEqual({
      date: '2026-12-19',
      time: '10:05',
    });
    expect(riyadhDateFromIso('2026-12-19T21:30:00.000Z')).toBe('2026-12-20');
    expect(isoFromRiyadhDateTime('2026-12-19', '15:00')).toBe('2026-12-19T12:00:00.000Z');
  });

  it('validates date and time strings', () => {
    expect(isValidDateString('2026-12-19')).toBe(true);
    expect(isValidDateString('2026-02-30')).toBe(false);
    expect(isValidDateString('19-12-2026')).toBe(false);
    expect(isValidTimeString('15:00')).toBe(true);
    expect(isValidTimeString('24:00')).toBe(false);
  });

  it('adds days and months across month/year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addMonths('2026-12-19', 3)).toBe('2027-03-19');
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(daysBetweenDates('2026-12-19', '2026-12-22')).toBe(3);
    expect(isDateInRange('2026-12-20', '2026-12-19', '2026-12-22')).toBe(true);
    expect(isDateInRange('2026-12-23', '2026-12-19', '2026-12-22')).toBe(false);
  });

  it('calculates nights and stay nights with check-out exclusive', () => {
    expect(nightsBetween('2026-12-19', '2026-12-21')).toBe(2);
    expect(nightsBetween('2026-12-19', '2026-12-19')).toBe(0);
    expect(nightsBetween('2026-12-21', '2026-12-19')).toBe(0);
    expect(stayNights('2026-12-19', '2026-12-21')).toEqual(['2026-12-19', '2026-12-20']);
  });

  it('detects half-open date range overlaps', () => {
    expect(dateRangesOverlap('2026-12-19', '2026-12-21', '2026-12-21', '2026-12-23')).toBe(false);
    expect(dateRangesOverlap('2026-12-19', '2026-12-21', '2026-12-20', '2026-12-23')).toBe(true);
    expect(dateRangesOverlap('2026-12-19', '2026-12-21', '2026-12-18', '2026-12-19')).toBe(false);
  });

  it('converts minutes and lists upcoming dates', () => {
    expect(timeToMinutes('15:30')).toBe(930);
    expect(minutesToTime(930)).toBe('15:30');
    expect(minutesToTime(1500)).toBe('01:00');
    expect(nextDates('2026-12-30', 3)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
    expect(weekdayOfDate('2026-12-19')).toBe('sat');
  });
});

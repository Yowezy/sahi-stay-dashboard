import { describe, expect, it } from 'vitest';
import {
  formatBookingRange,
  formatDateAr,
  formatDateRangeAr,
  formatDateTimeAr,
  formatNights,
  formatNumber,
  formatPricePerNight,
  formatSar,
  formatShortDateAr,
  formatTimeAr,
  NUMBER_LOCALE,
} from './format';

describe('shared Arabic formatting', () => {
  it('uses Latin digits for all numbers and currency', () => {
    expect(NUMBER_LOCALE).toBe('ar-SA-u-nu-latn');
    expect(formatNumber(1234)).toBe('1,234');
    expect(formatSar(840)).toBe('840 ر.س');
    expect(formatPricePerNight(420)).toBe('420 ر.س / ليلة');
    expect(formatSar(249)).not.toMatch(/[٠-٩]/);
  });

  it('formats Arabic dates with optional weekday/year', () => {
    expect(formatDateAr('2026-12-19')).toBe('السبت 19 ديسمبر 2026');
    expect(formatDateAr('2026-12-19', { weekday: false })).toBe('19 ديسمبر 2026');
    expect(formatShortDateAr('2026-12-19')).toBe('19 ديسمبر');
  });

  it('formats same-month and cross-month ranges', () => {
    expect(formatDateRangeAr('2026-12-19', '2026-12-21')).toBe('19 – 21 ديسمبر 2026');
    expect(formatDateRangeAr('2026-12-30', '2027-01-02')).toBe('30 ديسمبر – 2 يناير 2027');
    expect(formatBookingRange('2026-12-19', '2026-12-21')).toBe('19 – 21 ديسمبر 2026');
  });

  it('formats 12-hour Arabic times', () => {
    expect(formatTimeAr('15:00')).toBe('3:00 م');
    expect(formatTimeAr('00:05')).toBe('12:05 ص');
    expect(formatTimeAr('12:30')).toBe('12:30 م');
  });

  it('formats ISO instants in Asia/Riyadh with Latin digits', () => {
    expect(formatDateTimeAr('2026-12-19T10:00:00.000Z')).toContain('19 ديسمبر 2026');
    expect(formatDateTimeAr('2026-12-19T10:00:00.000Z')).toContain('1:00 م');
    expect(formatDateTimeAr(null)).toBe('');
    expect(formatDateTimeAr('invalid')).toBe('');
  });

  it('uses correct Arabic night plurals with Latin digits', () => {
    expect(formatNights(1)).toBe('ليلة واحدة');
    expect(formatNights(2)).toBe('ليلتان');
    expect(formatNights(5)).toBe('5 ليالٍ');
    expect(formatNights(12)).toBe('12 ليلة');
  });
});

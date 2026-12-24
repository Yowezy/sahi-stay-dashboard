import { describe, expect, it } from 'vitest';
import { bookingStatusPresentation } from './bookingStatusPresentation';

const base = { holdExpiresAt: '2026-12-24T13:08:00.000Z' } as const;

describe('bookingStatusPresentation', () => {
  it.each([
    ['awaiting-payment', 'unpaid', null, 'بانتظار الدفع', null, true],
    ['awaiting-payment', 'claimed', null, 'بانتظار التأكيد', null, false],
    ['awaiting-payment', 'paid', null, 'بانتظار التأكيد', null, false],
    ['confirmed', 'paid', 'sent', 'مؤكد', null, false],
    ['confirmed', 'paid', null, 'مؤكد', null, false],
    ['confirmed', 'paid', 'pending', 'مؤكد', 'التأكيد قيد الإرسال', false],
    ['confirmed', 'paid', 'failed', 'مؤكد', 'فشل إرسال التأكيد', false],
    ['confirmed', 'paid', 'not_sent', 'مؤكد', 'لم يُرسل التأكيد', false],
    ['confirmed', 'unpaid', null, 'مؤكد', 'الدفع: غير مدفوع', false],
    ['cancelled', 'unpaid', 'not_sent', 'ملغي', null, false],
    ['cancelled', 'claimed', 'failed', 'ملغي', null, false],
    ['cancelled', 'paid', 'not_sent', 'ملغي', null, false],
    ['expired', 'unpaid', null, 'منتهي', null, false],
    ['expired', 'claimed', 'failed', 'منتهي', null, false],
  ] as const)(
    '%s + %s + %s -> %s / %s',
    (status, paymentStatus, confirmationDelivery, primaryLabel, secondaryLabel, showHoldExpiry) => {
      expect(
        bookingStatusPresentation({ ...base, status, paymentStatus, confirmationDelivery }),
      ).toMatchObject({ primaryLabel, secondaryLabel, showHoldExpiry });
    },
  );
});

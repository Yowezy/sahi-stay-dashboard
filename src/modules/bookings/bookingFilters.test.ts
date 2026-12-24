import { describe, expect, it } from 'vitest';
import type { Booking } from '../../data/types';
import {
  BOOKING_CHIPS,
  DEFAULT_BOOKING_FILTERS,
  filterBookings,
  parseBookingFilters,
  serializeBookingFilters,
} from './bookingFilters';

const TODAY = '2026-12-19';

function booking(overrides: Partial<Booking>): Booking {
  return {
    id: 'booking-test',
    stayId: 'stay-test',
    reference: 'SS-TEST01',
    guestName: 'ضيف تجريبي',
    guestPhone: '0500000001',
    apartmentId: 'apt-test',
    apartmentName: 'شقة تجريبية',
    checkIn: '2026-12-25',
    checkOut: '2026-12-27',
    nights: 2,
    totalSar: 1000,
    status: 'confirmed',
    paymentStatus: 'paid',
    holdExpiresAt: null,
    confirmationDelivery: 'sent',
    paymentProofUrl: null,
    paymentClaimedAt: null,
    paymentProofExpiresAt: null,
    paymentProofKind: null,
    paymentProofMimeType: null,
    paymentProofReceivedAt: null,
    source: 'manual',
    coordinatorId: null,
    coordinatorName: '',
    notes: '',
    createdAt: '2026-12-18T08:00:00.000Z',
    updatedAt: '2026-12-18T08:00:00.000Z',
    ...overrides,
  };
}

describe('booking filter contract', () => {
  it('keeps one status dimension of seven chips with «الكل» first', () => {
    expect(BOOKING_CHIPS.map((chip) => chip.label)).toEqual([
      'الكل',
      'يحتاج إجراء',
      'بانتظار التأكيد',
      'بانتظار الدفع',
      'مؤكد',
      'ملغي',
      'منتهي',
    ]);
  });

  it('maps legacy arrivals/departures chips onto the date preset', () => {
    expect(parseBookingFilters(new URLSearchParams('chip=arrivals-today'))).toMatchObject({
      chip: 'all',
      preset: 'arrivals-today',
    });
    expect(parseBookingFilters(new URLSearchParams('chip=departures-today'))).toMatchObject({
      chip: 'all',
      preset: 'departures-today',
    });
  });

  it('parses and serializes the preset param, keeping from/to for custom only', () => {
    const parsed = parseBookingFilters(
      new URLSearchParams('preset=custom&from=2026-12-20&to=2026-12-22&chip=all'),
    );
    expect(parsed).toMatchObject({ preset: 'custom', from: '2026-12-20', to: '2026-12-22' });
    expect(serializeBookingFilters(parsed).toString()).toContain('preset=custom');
    expect(serializeBookingFilters(parsed).toString()).toContain('from=2026-12-20');

    const arrivals = parseBookingFilters(
      new URLSearchParams('preset=arrivals-today&chip=all&from=2026-12-20'),
    );
    expect(arrivals.from).toBe('');
    expect(serializeBookingFilters(arrivals).toString()).toBe('chip=all&preset=arrivals-today');

    // A raw legacy range without a preset is a custom stay-date range.
    expect(parseBookingFilters(new URLSearchParams('from=2026-12-20')).preset).toBe('custom');
    // An invalid custom range is preserved so the page can surface its error.
    expect(
      parseBookingFilters(new URLSearchParams('preset=custom&from=2026-12-22&to=2026-12-20')),
    ).toMatchObject({ from: '2026-12-22', to: '2026-12-20' });
  });

  it('shows a healthy future confirmed booking under «مؤكد», not «يحتاج إجراء»', () => {
    const healthy = booking({});
    const needsAction = filterBookings([healthy], DEFAULT_BOOKING_FILTERS, TODAY);
    expect(needsAction).toEqual([]);
    const confirmed = filterBookings(
      [healthy],
      { ...DEFAULT_BOOKING_FILTERS, chip: 'confirmed' },
      TODAY,
    );
    expect(confirmed).toEqual([healthy]);
  });

  it('composes date presets with the status chip', () => {
    const arriving = booking({ id: 'arriving', checkIn: TODAY, checkOut: '2026-12-21' });
    const departing = booking({ id: 'departing', checkIn: '2026-12-17', checkOut: TODAY });
    const cancelledArrival = booking({
      id: 'cancelled-arrival',
      checkIn: TODAY,
      checkOut: '2026-12-21',
      status: 'cancelled',
    });
    const all = [arriving, departing, cancelledArrival];
    expect(
      filterBookings(all, { ...DEFAULT_BOOKING_FILTERS, chip: 'all', preset: 'arrivals-today' }, TODAY)
        .map((item) => item.id),
    ).toEqual(['arriving']);
    expect(
      filterBookings(all, { ...DEFAULT_BOOKING_FILTERS, chip: 'all', preset: 'departures-today' }, TODAY)
        .map((item) => item.id),
    ).toEqual(['departing']);
    // Custom ranges use stay-overlap semantics.
    expect(
      filterBookings(
        all,
        {
          ...DEFAULT_BOOKING_FILTERS,
          chip: 'all',
          preset: 'custom',
          from: '2026-12-18',
          to: '2026-12-18',
        },
        TODAY,
      ).map((item) => item.id),
    ).toEqual(['departing']);
  });
});

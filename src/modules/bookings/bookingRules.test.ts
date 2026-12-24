import { describe, expect, it } from 'vitest';
import { createSeedData } from '../../data/seed';
import { addDays } from '../../data/time';
import type { Apartment, Booking } from '../../data/types';
import {
  bookingErrorList,
  createEmptyBookingDraft,
  findBookingConflict,
  getApartmentCalendar,
  getBookingQuote,
  sortBookings,
  validateBookingDraft,
} from './bookingRules';

const TODAY = '2026-12-19';

function apartment(overrides: Partial<Apartment> = {}): Apartment {
  return {
    id: 'apt-1',
    stayId: 'stay-1',
    name: 'شقة الياسمين',
    city: 'الرياض',
    district: 'حي الياسمين',
    locationUrl: 'https://maps.google.com/?q=yasmin',
    pricePerNightSar: 420,
    maxGuests: 4,
    bedrooms: 2,
    bathrooms: 2,
    notes: '',
    latitude: null,
    longitude: null,
    blockedDates: [],
    unitNumber: '',
    buildingOrFloor: '',
    entryMethod: '',
    accessCode: '',
    parkingInstructions: '',
    wifiNetworkName: '',
    wifiPassword: '',
    additionalEntryInstructions: '',
    createdAt: '2026-11-01T08:00:00.000Z',
    ...overrides,
  };
}

function booking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: 'booking-1',
    stayId: 'stay-1',
    reference: 'SS-ABC123',
    guestName: 'خالد الشمري',
    guestPhone: '0551001001',
    apartmentId: 'apt-1',
    apartmentName: 'شقة الياسمين',
    checkIn: '2026-12-20',
    checkOut: '2026-12-22',
    nights: 2,
    totalSar: 840,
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
    source: 'whatsapp',
    coordinatorId: null,
    coordinatorName: '',
    notes: '',
    createdAt: '2026-12-18T08:00:00.000Z',
    updatedAt: '2026-12-18T08:00:00.000Z',
    ...overrides,
  };
}

function validDraft() {
  return {
    ...createEmptyBookingDraft('apt-1'),
    guestName: 'نورة الحربي',
    guestPhone: '0551234567',
    checkIn: '2026-12-23',
    checkOut: '2026-12-25',
  };
}

describe('booking rules', () => {
  it('computes nights and total from nightly price', () => {
    expect(getBookingQuote(apartment(), '2026-12-19', '2026-12-22')).toEqual({
      nights: 3,
      totalSar: 1260,
    });
    expect(getBookingQuote(apartment(), '2026-12-19', '2026-12-19')).toEqual({
      nights: 0,
      totalSar: 0,
    });
    expect(getBookingQuote(null, '2026-12-19', '2026-12-22')).toEqual({
      nights: 0,
      totalSar: 0,
    });
  });

  it('validates required guest fields, dates and checkout after checkin', () => {
    const errors = validateBookingDraft(createEmptyBookingDraft(''), {
      apartments: [apartment()],
      bookings: [],
      today: TODAY,
    });
    expect(errors.guestName).toBeDefined();
    expect(errors.guestPhone).toBeDefined();
    expect(errors.apartmentId).toBeDefined();
    expect(errors.checkIn).toBeDefined();
    expect(errors.checkOut).toBeDefined();
    expect(bookingErrorList(errors).length).toBeGreaterThan(0);

    const draft = validDraft();
    expect(
      validateBookingDraft(
        { ...draft, guestPhone: 'abc' },
        { apartments: [apartment()], bookings: [], today: TODAY },
      ).guestPhone,
    ).toBeDefined();
    expect(
      validateBookingDraft(
        { ...draft, checkIn: '2026-12-18' },
        { apartments: [apartment()], bookings: [], today: TODAY },
      ).checkIn,
    ).toContain('قبل اليوم');
    expect(
      validateBookingDraft(
        { ...draft, checkOut: '2026-12-23' },
        { apartments: [apartment()], bookings: [], today: TODAY },
      ).checkOut,
    ).toContain('بعد تاريخ الوصول');
  });

  it('rejects blocked dates and overlapping active bookings but ignores cancelled ones', () => {
    const draft = validDraft();
    const blocked = apartment({ blockedDates: ['2026-12-24'] });
    const blockedErrors = validateBookingDraft(draft, {
      apartments: [blocked],
      bookings: [],
      today: TODAY,
    });
    expect(blockedErrors.checkIn).toContain('مغلقة');

    const active = booking({ checkIn: '2026-12-24', checkOut: '2026-12-27' });
    const conflictErrors = validateBookingDraft(draft, {
      apartments: [apartment()],
      bookings: [active],
      today: TODAY,
    });
    expect(conflictErrors.checkIn).toContain('محجوزة');

    expect(findBookingConflict([active], 'apt-1', '2026-12-25', '2026-12-27')).toBe(active);
    expect(findBookingConflict([active], 'apt-2', '2026-12-25', '2026-12-27')).toBeNull();
    expect(
      findBookingConflict(
        [booking({ status: 'cancelled', checkIn: '2026-12-24', checkOut: '2026-12-27' })],
        'apt-1',
        '2026-12-25',
        '2026-12-27',
      ),
    ).toBeNull();
    expect(
      validateBookingDraft(draft, {
        apartments: [apartment()],
        bookings: [booking({ status: 'cancelled', checkIn: '2026-12-24', checkOut: '2026-12-27' })],
        today: TODAY,
      }),
    ).toEqual({});

    // Adjacent stays do not overlap: previous checkout day is the next check-in.
    expect(findBookingConflict([active], 'apt-1', '2026-12-22', '2026-12-24')).toBeNull();
  });

  it('builds the availability calendar from active bookings and blocked dates', () => {
    const apt = apartment({ blockedDates: ['2026-12-23'] });
    const bookings = [
      booking({ id: 'b1', checkIn: '2026-12-20', checkOut: '2026-12-22', status: 'confirmed' }),
      booking({ id: 'b2', checkIn: '2026-12-21', checkOut: '2026-12-24', status: 'cancelled' }),
      booking({ id: 'b3', checkIn: '2026-12-25', checkOut: '2026-12-27', status: 'awaiting-payment' }),
    ];
    const calendar = getApartmentCalendar(apt, bookings, TODAY, 8, TODAY);
    const byDate = Object.fromEntries(calendar.map((night) => [night.date, night.status]));
    expect(byDate['2026-12-18']).toBeUndefined();
    expect(byDate['2026-12-19']).toBe('available');
    expect(byDate['2026-12-20']).toBe('booked');
    expect(byDate['2026-12-21']).toBe('booked');
    expect(byDate['2026-12-22']).toBe('available');
    expect(byDate['2026-12-23']).toBe('blocked');
    expect(byDate['2026-12-25']).toBe('booked');
    expect(calendar.find((night) => night.date === '2026-12-20')?.booking?.reference).toBe(
      'SS-ABC123',
    );
    // Past dates are marked when start date is before today.
    const pastCalendar = getApartmentCalendar(apt, bookings, '2026-12-18', 3, TODAY);
    expect(pastCalendar[0]?.status).toBe('past');
  });

  it('sorts bookings by check-in ascending then newest first', () => {
    const sorted = sortBookings([
      booking({ id: 'later', checkIn: '2026-12-25', checkOut: '2026-12-27' }),
      booking({ id: 'same-old', checkIn: '2026-12-20', checkOut: '2026-12-22', createdAt: '2026-12-10T08:00:00.000Z' }),
      booking({ id: 'same-new', checkIn: '2026-12-20', checkOut: '2026-12-23', createdAt: '2026-12-18T08:00:00.000Z' }),
    ]);
    expect(sorted.map((item) => item.id)).toEqual(['same-new', 'same-old', 'later']);
  });

  it('matches seeded today/tomorrow expectations', () => {
    const seed = createSeedData(TODAY);
    const tomorrow = addDays(TODAY, 1);
    expect(seed.bookings.some((item) => item.checkIn === tomorrow)).toBe(true);
    expect(seed.bookings.some((item) => item.checkIn === TODAY)).toBe(true);
  });
});

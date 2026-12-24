import type { Booking, BookingSource } from '../../data/types';
import { needsConfirmation } from './confirmationQueue';

export type BookingChip =
  | 'all'
  | 'needs-action'
  | 'awaiting-confirmation'
  | 'awaiting-payment'
  | 'confirmed'
  | 'cancelled'
  | 'expired';

/** Date dimension of the bookings register, separate from the status chip. */
export type BookingDatePreset = 'all' | 'arrivals-today' | 'departures-today' | 'custom';

export type BookingSort = 'urgency' | 'arrival' | 'created';

export interface BookingFilters {
  chip: BookingChip;
  preset: BookingDatePreset;
  search: string;
  apartmentId: string;
  coordinatorId: string;
  source: 'all' | BookingSource;
  from: string;
  to: string;
  sort: BookingSort;
}

export const DEFAULT_BOOKING_FILTERS: BookingFilters = {
  chip: 'needs-action',
  preset: 'all',
  search: '',
  apartmentId: 'all',
  coordinatorId: 'all',
  source: 'all',
  from: '',
  to: '',
  sort: 'urgency',
};

export const BOOKING_CHIPS: Array<{ id: BookingChip; label: string }> = [
  { id: 'all', label: 'الكل' },
  { id: 'needs-action', label: 'يحتاج إجراء' },
  { id: 'awaiting-confirmation', label: 'بانتظار التأكيد' },
  { id: 'awaiting-payment', label: 'بانتظار الدفع' },
  { id: 'confirmed', label: 'مؤكد' },
  { id: 'cancelled', label: 'ملغي' },
  { id: 'expired', label: 'منتهي' },
];

export const BOOKING_DATE_PRESETS: Array<{ id: BookingDatePreset; label: string }> = [
  { id: 'all', label: 'كل التواريخ' },
  { id: 'arrivals-today', label: 'وصول اليوم' },
  { id: 'departures-today', label: 'مغادرة اليوم' },
  { id: 'custom', label: 'نطاق مخصص' },
];

const CHIP_IDS = new Set(BOOKING_CHIPS.map((chip) => chip.id));

export function parseBookingFilters(params: URLSearchParams): BookingFilters {
  const chip = params.get('chip') ?? '';
  const presetParam = params.get('preset') ?? '';
  const sort = params.get('sort') ?? '';
  const source = params.get('source') ?? '';
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  // Legacy links carried the date presets as chips; map them onto the date
  // dimension with the status chip reset to «الكل».
  const legacyPreset: BookingDatePreset | null =
    chip === 'arrivals-today' || chip === 'departures-today' ? chip : null;
  let preset: BookingDatePreset = 'all';
  if (presetParam === 'all') {
    preset = 'all';
  } else if (
    presetParam === 'arrivals-today' ||
    presetParam === 'departures-today' ||
    presetParam === 'custom'
  ) {
    preset = presetParam;
  } else if (legacyPreset) {
    preset = legacyPreset;
  } else if (from || to) {
    // Older links with only a raw range are a custom stay-date range.
    preset = 'custom';
  }
  return {
    chip: legacyPreset
      ? 'all'
      : CHIP_IDS.has(chip as BookingChip)
        ? (chip as BookingChip)
        : DEFAULT_BOOKING_FILTERS.chip,
    preset,
    search: params.get('q') ?? '',
    apartmentId: params.get('apartment') || 'all',
    coordinatorId: params.get('coordinator') || 'all',
    source: source === 'whatsapp' || source === 'manual' ? source : 'all',
    from: preset === 'custom' ? from : '',
    to: preset === 'custom' ? to : '',
    sort: sort === 'arrival' || sort === 'created' ? sort : 'urgency',
  };
}

export function serializeBookingFilters(filters: BookingFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.chip !== DEFAULT_BOOKING_FILTERS.chip) params.set('chip', filters.chip);
  if (filters.preset !== DEFAULT_BOOKING_FILTERS.preset) params.set('preset', filters.preset);
  if (filters.search.trim()) params.set('q', filters.search.trim());
  if (filters.apartmentId !== 'all') params.set('apartment', filters.apartmentId);
  if (filters.coordinatorId !== 'all') params.set('coordinator', filters.coordinatorId);
  if (filters.source !== 'all') params.set('source', filters.source);
  if (filters.preset === 'custom' && filters.from) params.set('from', filters.from);
  if (filters.preset === 'custom' && filters.to) params.set('to', filters.to);
  if (filters.sort !== DEFAULT_BOOKING_FILTERS.sort) params.set('sort', filters.sort);
  return params;
}

function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.startsWith('966')) return digits.slice(3);
  if (digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export function needsAction(booking: Booking, today: string): boolean {
  if (needsConfirmation(booking)) return true;
  if (booking.status === 'awaiting-payment' && booking.paymentStatus === 'unpaid') {
    return booking.checkIn >= today;
  }
  if (
    booking.status === 'confirmed' &&
    booking.confirmationDelivery !== null &&
    booking.confirmationDelivery !== 'sent'
  ) {
    return true;
  }
  return false;
}

function matchesChip(booking: Booking, chip: BookingChip, today: string): boolean {
  switch (chip) {
    case 'needs-action':
      // One definition shared with Today: only bookings that need action.
      return needsAction(booking, today);
    case 'awaiting-confirmation':
      return needsConfirmation(booking);
    case 'awaiting-payment':
      return booking.status === 'awaiting-payment' && booking.paymentStatus === 'unpaid';
    case 'confirmed':
      return booking.status === 'confirmed';
    case 'cancelled':
      return booking.status === 'cancelled';
    case 'expired':
      return booking.status === 'expired';
    case 'all':
      return true;
  }
}

function matchesPreset(booking: Booking, filters: BookingFilters, today: string): boolean {
  switch (filters.preset) {
    case 'arrivals-today':
      return booking.checkIn === today && booking.status !== 'cancelled' && booking.status !== 'expired';
    case 'departures-today':
      return booking.checkOut === today && booking.status !== 'cancelled' && booking.status !== 'expired';
    case 'custom':
      // Stay-overlap semantics: the stay intersects the chosen range.
      return (!filters.from || booking.checkOut > filters.from) && (!filters.to || booking.checkIn <= filters.to);
    case 'all':
      return true;
  }
}

function urgencyRank(booking: Booking, today: string): number {
  if (needsConfirmation(booking)) return 0;
  if (booking.status === 'awaiting-payment') return 1;
  if (booking.status === 'confirmed' && booking.confirmationDelivery && booking.confirmationDelivery !== 'sent') return 2;
  if (booking.status === 'confirmed' && booking.checkIn === today) return 3;
  if (booking.status === 'confirmed' && booking.checkOut === today) return 4;
  if (booking.status === 'confirmed') return 5;
  return 6;
}

export function filterBookings(
  bookings: Booking[],
  filters: BookingFilters,
  today: string,
): Booking[] {
  const query = filters.search.trim().toLocaleLowerCase();
  const queryPhone = normalizePhone(filters.search);
  return bookings
    .filter((booking) => matchesChip(booking, filters.chip, today))
    .filter((booking) => matchesPreset(booking, filters, today))
    .filter((booking) => filters.apartmentId === 'all' || booking.apartmentId === filters.apartmentId)
    .filter(
      (booking) =>
        filters.coordinatorId === 'all' || booking.coordinatorId === filters.coordinatorId,
    )
    .filter((booking) => filters.source === 'all' || booking.source === filters.source)
    .filter((booking) => {
      if (!query) return true;
      const haystack = [
        booking.guestName,
        booking.reference,
        booking.apartmentName,
        booking.coordinatorName,
        booking.notes,
      ]
        .join(' ')
        .toLocaleLowerCase();
      if (haystack.includes(query)) return true;
      return queryPhone.length >= 4 && normalizePhone(booking.guestPhone).includes(queryPhone);
    })
    .sort((a, b) => {
      if (filters.sort === 'created') return b.createdAt.localeCompare(a.createdAt);
      if (filters.sort === 'arrival') {
        if (a.checkIn !== b.checkIn) return a.checkIn.localeCompare(b.checkIn);
        return a.createdAt.localeCompare(b.createdAt);
      }
      const rank = urgencyRank(a, today) - urgencyRank(b, today);
      if (rank !== 0) return rank;
      if (a.checkIn !== b.checkIn) return a.checkIn.localeCompare(b.checkIn);
      return a.createdAt.localeCompare(b.createdAt);
    });
}

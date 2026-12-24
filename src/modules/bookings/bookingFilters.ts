import type { Booking, BookingSource } from '../../data/types';
import { needsConfirmation } from './confirmationQueue';

export type BookingChip =
  | 'needs-action'
  | 'awaiting-confirmation'
  | 'awaiting-payment'
  | 'arrivals-today'
  | 'departures-today'
  | 'confirmed'
  | 'cancelled'
  | 'expired'
  | 'all';

export type BookingSort = 'urgency' | 'arrival' | 'created';

export interface BookingFilters {
  chip: BookingChip;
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
  search: '',
  apartmentId: 'all',
  coordinatorId: 'all',
  source: 'all',
  from: '',
  to: '',
  sort: 'urgency',
};

export const BOOKING_CHIPS: Array<{ id: BookingChip; label: string }> = [
  { id: 'needs-action', label: 'يحتاج إجراء' },
  { id: 'awaiting-confirmation', label: 'بانتظار التأكيد' },
  { id: 'awaiting-payment', label: 'بانتظار الدفع' },
  { id: 'arrivals-today', label: 'وصول اليوم' },
  { id: 'departures-today', label: 'مغادرة اليوم' },
  { id: 'confirmed', label: 'مؤكد' },
  { id: 'cancelled', label: 'ملغي' },
  { id: 'expired', label: 'منتهي' },
  { id: 'all', label: 'الكل' },
];

const CHIP_IDS = new Set(BOOKING_CHIPS.map((chip) => chip.id));

export function parseBookingFilters(params: URLSearchParams): BookingFilters {
  const chip = params.get('chip') ?? '';
  const sort = params.get('sort') ?? '';
  const source = params.get('source') ?? '';
  return {
    chip: CHIP_IDS.has(chip as BookingChip) ? (chip as BookingChip) : DEFAULT_BOOKING_FILTERS.chip,
    search: params.get('q') ?? '',
    apartmentId: params.get('apartment') || 'all',
    coordinatorId: params.get('coordinator') || 'all',
    source: source === 'whatsapp' || source === 'manual' ? source : 'all',
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    sort: sort === 'arrival' || sort === 'created' ? sort : 'urgency',
  };
}

export function serializeBookingFilters(filters: BookingFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.chip !== DEFAULT_BOOKING_FILTERS.chip) params.set('chip', filters.chip);
  if (filters.search.trim()) params.set('q', filters.search.trim());
  if (filters.apartmentId !== 'all') params.set('apartment', filters.apartmentId);
  if (filters.coordinatorId !== 'all') params.set('coordinator', filters.coordinatorId);
  if (filters.source !== 'all') params.set('source', filters.source);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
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
      return needsAction(booking, today) || (booking.status === 'confirmed' && booking.checkOut >= today);
    case 'awaiting-confirmation':
      return needsConfirmation(booking);
    case 'awaiting-payment':
      return booking.status === 'awaiting-payment' && booking.paymentStatus === 'unpaid';
    case 'arrivals-today':
      return booking.checkIn === today && booking.status !== 'cancelled' && booking.status !== 'expired';
    case 'departures-today':
      return booking.checkOut === today && booking.status !== 'cancelled' && booking.status !== 'expired';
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
    .filter((booking) => filters.apartmentId === 'all' || booking.apartmentId === filters.apartmentId)
    .filter(
      (booking) =>
        filters.coordinatorId === 'all' || booking.coordinatorId === filters.coordinatorId,
    )
    .filter((booking) => filters.source === 'all' || booking.source === filters.source)
    .filter((booking) => !filters.from || booking.checkOut > filters.from)
    .filter((booking) => !filters.to || booking.checkIn <= filters.to)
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

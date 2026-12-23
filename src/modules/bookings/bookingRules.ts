import { isBlockingBookingStatus } from '../../data/bookingStatus';
import { addDays, dateRangesOverlap, isValidDateString, stayNights } from '../../data/time';
import type { Apartment, Booking } from '../../data/types';
import { formatDateAr, formatNights, formatSar } from '../../shared/format';
import { isValidPhoneNumber } from '../../shared/validation';

export interface BookingDraft {
  guestName: string;
  status: 'awaiting-payment' | 'confirmed';
  guestPhone: string;
  apartmentId: string;
  checkIn: string;
  checkOut: string;
  coordinatorId: string;
  notes: string;
}

export type BookingErrors = Partial<Record<keyof BookingDraft | 'form', string>>;

export function createEmptyBookingDraft(apartmentId = ''): BookingDraft {
  return {
    guestName: '',
    status: 'awaiting-payment',
    guestPhone: '',
    apartmentId,
    checkIn: '',
    checkOut: '',
    coordinatorId: '',
    notes: '',
  };
}

export interface BookingValidationContext {
  apartments: Apartment[];
  bookings: Booking[];
  today: string;
  excludeBookingId?: string;
}

/** Finds an active booking for the same apartment that shares any stay night. */
export function findBookingConflict(
  bookings: Booking[],
  apartmentId: string,
  checkIn: string,
  checkOut: string,
  excludeBookingId?: string,
): Booking | null {
  if (!isValidDateString(checkIn) || !isValidDateString(checkOut) || checkOut <= checkIn) {
    return null;
  }
  return (
    bookings.find(
      (booking) =>
        booking.id !== excludeBookingId &&
        booking.apartmentId === apartmentId &&
        isBlockingBookingStatus(booking.status) &&
        dateRangesOverlap(checkIn, checkOut, booking.checkIn, booking.checkOut),
    ) ?? null
  );
}

export function getBookingQuote(
  apartment: Apartment | null | undefined,
  checkIn: string,
  checkOut: string,
): { nights: number; totalSar: number } {
  if (!apartment || !isValidDateString(checkIn) || !isValidDateString(checkOut) || checkOut <= checkIn) {
    return { nights: 0, totalSar: 0 };
  }
  const nights = stayNights(checkIn, checkOut).length;
  return { nights, totalSar: nights * apartment.pricePerNightSar };
}

export function validateBookingDraft(
  draft: BookingDraft,
  context: BookingValidationContext,
): BookingErrors {
  const errors: BookingErrors = {};
  const guestName = draft.guestName.trim();
  if (!guestName) errors.guestName = 'اسم الضيف مطلوب.';
  else if (guestName.length < 2) errors.guestName = 'اسم الضيف قصير جداً.';
  else if (guestName.length > 120) errors.guestName = 'اسم الضيف طويل جداً (الحد 120 حرفاً).';

  const guestPhone = draft.guestPhone.trim();
  if (!guestPhone) errors.guestPhone = 'رقم جوال الضيف مطلوب.';
  else if (!isValidPhoneNumber(guestPhone)) {
    errors.guestPhone = 'رقم جوال الضيف غير صحيح. تأكد من الرقم.';
  }

  const apartment = context.apartments.find((item) => item.id === draft.apartmentId) ?? null;
  if (!apartment) errors.apartmentId = 'اختر الشقة.';

  const checkIn = draft.checkIn.trim();
  const checkOut = draft.checkOut.trim();
  let datesValid = true;
  if (!checkIn || !isValidDateString(checkIn)) {
    errors.checkIn = 'تاريخ الوصول مطلوب بصيغة صحيحة.';
    datesValid = false;
  } else if (checkIn < context.today) {
    errors.checkIn = 'تاريخ الوصول لا يمكن أن يكون قبل اليوم.';
    datesValid = false;
  }

  if (!checkOut || !isValidDateString(checkOut)) {
    errors.checkOut = 'تاريخ المغادرة مطلوب بصيغة صحيحة.';
    datesValid = false;
  } else if (datesValid && checkOut <= checkIn) {
    errors.checkOut = 'تاريخ المغادرة يجب أن يكون بعد تاريخ الوصول.';
    datesValid = false;
  }

  const notes = draft.notes.trim();
  if (notes.length > 500) errors.notes = 'ملاحظات الحجز طويلة جداً (الحد 500 حرف).';

  if (apartment && datesValid && !errors.checkOut) {
    const blocked = stayNights(checkIn, checkOut).some((date) =>
      apartment.blockedDates.includes(date),
    );
    if (blocked) {
      errors.checkIn = 'الشقة مغلقة في أحد التواريخ المختارة. اختر تواريخ ثانية.';
    } else {
      const conflict = findBookingConflict(
        context.bookings,
        apartment.id,
        checkIn,
        checkOut,
        context.excludeBookingId,
      );
      if (conflict) {
        errors.checkIn =
          `الشقة محجوزة في بعض التواريخ المختارة (${conflict.reference}: ` +
          `${formatDateAr(conflict.checkIn, { weekday: false })} – ` +
          `${formatDateAr(conflict.checkOut, { weekday: false })}). اختر تواريخ ثانية.`;
      }
    }
  }

  return errors;
}

export function bookingErrorList(errors: BookingErrors): string[] {
  const order: Array<keyof BookingErrors> = [
    'guestName',
    'guestPhone',
    'apartmentId',
    'status',
    'checkIn',
    'checkOut',
    'notes',
    'form',
  ];
  const messages: string[] = [];
  const seen = new Set<string>();
  for (const key of order) {
    const message = errors[key];
    if (message && !seen.has(message)) {
      seen.add(message);
      messages.push(message);
    }
  }
  return messages;
}

export type NightStatus = 'past' | 'blocked' | 'booked' | 'available' | 'checkout';

export interface CalendarNight {
  date: string;
  status: NightStatus;
  booking: Booking | null;
}

/**
 * Availability calendar for one apartment. Booked nights come from active
 * bookings [checkIn, checkOut); blocked dates are owner-closed check-in nights.
 */
export function getApartmentCalendar(
  apartment: Pick<Apartment, 'id' | 'blockedDates'>,
  bookings: Booking[],
  startDate: string,
  days: number,
  today: string,
): CalendarNight[] {
  const result: CalendarNight[] = [];
  const active = bookings.filter(
    (booking) => booking.apartmentId === apartment.id && isBlockingBookingStatus(booking.status),
  );
  for (let index = 0; index < days; index += 1) {
    const date = addDays(startDate, index);
    if (date < today) {
      result.push({ date, status: 'past', booking: null });
      continue;
    }
    const booking =
      active.find((item) => item.checkIn <= date && date < item.checkOut) ?? null;
    if (booking) {
      // Check-out day of the departing booking is free for the next guest.
      result.push({ date, status: 'booked', booking });
      continue;
    }
    const isBlocked = apartment.blockedDates.includes(date);
    result.push({ date, status: isBlocked ? 'blocked' : 'available', booking: null });
  }
  return result;
}

export function describeBookingStay(booking: Booking): string {
  return `${formatDateAr(booking.checkIn, { weekday: false })} – ${formatDateAr(booking.checkOut, { weekday: false })} · ${formatNights(booking.nights)} · ${formatSar(booking.totalSar)}`;
}

/** Compare helper for sorting bookings by arrival then creation time. */
export function sortBookings(bookings: Booking[]): Booking[] {
  return [...bookings].sort((a, b) => {
    if (a.checkIn !== b.checkIn) return a.checkIn.localeCompare(b.checkIn);
    return b.createdAt.localeCompare(a.createdAt);
  });
}

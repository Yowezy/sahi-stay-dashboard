import { ApiError } from '../api/errors';
import { isBlockingBookingStatus } from '../bookingStatus';
import { BookingConflictError, InvalidReferenceError, RecordNotFoundError } from '../errors';
import type { BookingRepository } from '../repositories/BookingRepository';
import {
  dateRangesOverlap,
  isValidDateString,
  nightsBetween,
  stayNights,
} from '../time';
import type { Booking, CreateBookingInput } from '../types';
import type { LocalDatabase } from './LocalDatabase';

const REFERENCE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomReference(existing: Set<string>): string {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    let code = '';
    for (let i = 0; i < 6; i += 1) {
      const index = Math.floor(Math.random() * REFERENCE_ALPHABET.length);
      code += REFERENCE_ALPHABET[index];
    }
    const reference = `SS-${code}`;
    if (!existing.has(reference)) return reference;
  }
  return `SS-${Date.now().toString(36).toUpperCase().slice(-6).padStart(6, '0')}`;
}


export class LocalBookingRepository implements BookingRepository {
  private readonly db: LocalDatabase;

  constructor(db: LocalDatabase) {
    this.db = db;
  }

  async list(): Promise<Booking[]> {
    return this.db.read((snapshot) => snapshot.bookings);
  }

  async get(id: string): Promise<Booking | null> {
    return this.db.read((snapshot) => snapshot.bookings.find((item) => item.id === id) ?? null);
  }

  async create(input: CreateBookingInput): Promise<Booking> {
    if (!isValidDateString(input.checkIn)) throw new InvalidReferenceError('checkIn');
    if (!isValidDateString(input.checkOut)) throw new InvalidReferenceError('checkOut');
    if (input.checkOut <= input.checkIn) throw new InvalidReferenceError('checkOut');

    return this.db.mutate((draft) => {
      const apartment = draft.apartments.find((item) => item.id === input.apartmentId);
      if (!apartment) throw new InvalidReferenceError('apartmentId');

      let coordinator = null;
      if (input.coordinatorId) {
        coordinator = draft.coordinators.find((item) => item.id === input.coordinatorId) ?? null;
        if (!coordinator) throw new InvalidReferenceError('coordinatorId');
      }

      const nights = nightsBetween(input.checkIn, input.checkOut);
      const stayDates = stayNights(input.checkIn, input.checkOut);
      if (stayDates.some((date) => apartment.blockedDates.includes(date))) {
        throw new ApiError(409, 'apartment_blocked');
      }

      const conflict = draft.bookings.find((existing) => {
        if (existing.apartmentId !== apartment.id) return false;
        if (!isBlockingBookingStatus(existing.status)) return false;
        return dateRangesOverlap(
          input.checkIn,
          input.checkOut,
          existing.checkIn,
          existing.checkOut,
        );
      });
      if (conflict) throw new BookingConflictError(conflict);

      const nowIso = this.db.nowIso();
      const existingReferences = new Set(draft.bookings.map((item) => item.reference));
      const status = input.status === 'confirmed' ? 'confirmed' : 'awaiting-payment';
      const booking: Booking = {
        id: `booking-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        stayId: draft.settings.stayId,
        reference: randomReference(existingReferences),
        guestName: input.guestName.trim(),
        guestPhone: input.guestPhone.trim(),
        apartmentId: apartment.id,
        apartmentName: apartment.name,
        checkIn: input.checkIn,
        checkOut: input.checkOut,
        nights,
        totalSar: nights * apartment.pricePerNightSar,
        status,
        paymentStatus: status === 'confirmed' ? 'paid' : 'unpaid',
        holdExpiresAt:
          status === 'confirmed'
            ? null
            : new Date(this.db.now().getTime() + 2 * 3_600_000).toISOString(),
        confirmationDelivery: status === 'confirmed' ? 'sent' : null,
        paymentProofUrl: input.paymentProofUrl ?? null,
        paymentClaimedAt: null,
        paymentProofExpiresAt: null,
        paymentProofKind: null,
        paymentProofMimeType: null,
        paymentProofReceivedAt: null,
        source: input.source,
        coordinatorId: coordinator?.id ?? null,
        coordinatorName: coordinator?.name ?? '',
        notes: input.notes?.trim() ?? '',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      draft.bookings.push(booking);
      return booking;
    });
  }

  async confirm(id: string): Promise<Booking> {
    return this.db.mutate((draft) => {
      const booking = draft.bookings.find((item) => item.id === id);
      if (!booking) throw new RecordNotFoundError('Booking');
      booking.status = 'confirmed';
      booking.paymentStatus = 'paid';
      booking.holdExpiresAt = null;
      booking.confirmationDelivery = 'sent';
      booking.updatedAt = this.db.nowIso();
      return booking;
    });
  }

  async cancel(id: string): Promise<Booking> {
    return this.db.mutate((draft) => {
      const booking = draft.bookings.find((item) => item.id === id);
      if (!booking) throw new RecordNotFoundError('Booking');
      booking.status = 'cancelled';
      booking.paymentStatus = 'unpaid';
      booking.holdExpiresAt = null;
      booking.confirmationDelivery = 'sent';
      booking.updatedAt = this.db.nowIso();
      return booking;
    });
  }

  async rejectProof(id: string, reason: string): Promise<Booking> {
    const trimmed = reason.trim();
    if (trimmed.length < 3 || trimmed.length > 500) throw new ApiError(400, 'invalid_reason');
    if (/https?:\/\/|www\./i.test(trimmed)) throw new ApiError(400, 'links_not_allowed');
    return this.db.mutate((draft) => {
      const booking = draft.bookings.find((item) => item.id === id);
      if (!booking) throw new RecordNotFoundError('Booking');
      if (
        booking.status !== 'awaiting-payment' ||
        (booking.paymentStatus !== 'claimed' && !booking.paymentProofUrl)
      ) {
        throw new ApiError(409, 'proof_not_rejectable');
      }
      booking.paymentStatus = 'unpaid';
      booking.paymentProofUrl = null;
      booking.paymentClaimedAt = null;
      booking.paymentProofExpiresAt = null;
      booking.paymentProofKind = null;
      booking.paymentProofMimeType = null;
      booking.paymentProofReceivedAt = null;
      const extended = new Date(this.db.now().getTime() + 2 * 3_600_000).toISOString();
      booking.holdExpiresAt =
        booking.holdExpiresAt && booking.holdExpiresAt > extended
          ? booking.holdExpiresAt
          : extended;
      booking.updatedAt = this.db.nowIso();
      return booking;
    });
  }

  async resendConfirmation(id: string): Promise<Booking> {
    return this.db.mutate((draft) => {
      const booking = draft.bookings.find((item) => item.id === id);
      if (!booking) throw new RecordNotFoundError('Booking');
      if (booking.status !== 'confirmed') throw new ApiError(409, 'not_confirmed');
      booking.confirmationDelivery = 'sent';
      booking.updatedAt = this.db.nowIso();
      return booking;
    });
  }
}

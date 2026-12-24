import type { Booking } from '../../data/types';

/**
 * Frozen queue predicate shared by engine/dashboard/tests:
 * proof claimed and still awaiting the owner's confirmation decision.
 */
export function needsConfirmation(booking: Booking): boolean {
  return booking.status === 'awaiting-payment' && booking.paymentStatus === 'claimed';
}

export function confirmationQueue(bookings: Booking[]): Booking[] {
  return bookings
    .filter(needsConfirmation)
    .sort((a, b) => {
      const claimedA = a.paymentClaimedAt ?? a.paymentProofReceivedAt;
      const claimedB = b.paymentClaimedAt ?? b.paymentProofReceivedAt;
      if (claimedA && claimedB && claimedA !== claimedB) return claimedA.localeCompare(claimedB);
      if (claimedA && !claimedB) return -1;
      if (!claimedA && claimedB) return 1;
      if (a.checkIn !== b.checkIn) return a.checkIn.localeCompare(b.checkIn);
      return a.createdAt.localeCompare(b.createdAt);
    });
}

export function confirmationCount(bookings: Booking[]): number {
  return bookings.reduce((total, booking) => total + (needsConfirmation(booking) ? 1 : 0), 0);
}

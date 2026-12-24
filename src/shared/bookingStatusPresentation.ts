import type { Booking } from '../data/types';
import { CONFIRMATION_DELIVERY_LABELS, PAYMENT_STATUS_LABELS } from './labels';

export type BookingStatusTone = 'confirmed' | 'awaiting' | 'cancelled' | 'expired';

export interface BookingStatusPresentation {
  primaryLabel: string;
  tone: BookingStatusTone;
  secondaryLabel: string | null;
  showHoldExpiry: boolean;
}

/**
 * One owner-facing status derived from three independent contract axes:
 * booking lifecycle, payment/proof review, and confirmation delivery.
 * A secondary line is shown only when it is actionable and not already
 * implied by the primary status. Terminal bookings never repeat payment or
 * confirmation-delivery history; the current contract has no refund or
 * cancellation-delivery state that could justify an exception.
 */
export function bookingStatusPresentation(
  booking: Pick<Booking, 'status' | 'paymentStatus' | 'confirmationDelivery' | 'holdExpiresAt'>,
): BookingStatusPresentation {
  if (booking.status === 'cancelled') {
    return { primaryLabel: 'ملغي', tone: 'cancelled', secondaryLabel: null, showHoldExpiry: false };
  }
  if (booking.status === 'expired') {
    return { primaryLabel: 'منتهي', tone: 'expired', secondaryLabel: null, showHoldExpiry: false };
  }
  if (booking.status === 'awaiting-payment') {
    if (booking.paymentStatus === 'unpaid') {
      return {
        primaryLabel: 'بانتظار الدفع',
        tone: 'awaiting',
        secondaryLabel: null,
        showHoldExpiry: Boolean(booking.holdExpiresAt),
      };
    }
    // Proof has been claimed (or payment is already recorded): the next
    // owner action is confirmation, and the hold no longer expires under
    // the guest while proof is pending review.
    return {
      primaryLabel: 'بانتظار التأكيد',
      tone: 'awaiting',
      secondaryLabel: null,
      showHoldExpiry: false,
    };
  }

  const delivery = booking.confirmationDelivery;
  const deliveryLabel =
    delivery && delivery !== 'sent' ? CONFIRMATION_DELIVERY_LABELS[delivery] : null;
  const paymentLabel =
    booking.paymentStatus !== 'paid'
      ? `الدفع: ${PAYMENT_STATUS_LABELS[booking.paymentStatus]}`
      : null;
  return {
    primaryLabel: 'مؤكد',
    tone: 'confirmed',
    secondaryLabel: deliveryLabel ?? paymentLabel,
    showHoldExpiry: false,
  };
}

import type { BookingStatus } from './types';

/** Active statuses that occupy an apartment's nights and block deletion. */
export function isBlockingBookingStatus(status: BookingStatus): boolean {
  return status === 'awaiting-payment' || status === 'confirmed';
}

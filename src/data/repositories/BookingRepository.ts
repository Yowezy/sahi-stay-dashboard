import type { Booking, CreateBookingInput } from '../types';

export interface BookingRepository {
  list(): Promise<Booking[]>;
  get(id: string): Promise<Booking | null>;
  create(input: CreateBookingInput): Promise<Booking>;
  confirm(id: string): Promise<Booking>;
  cancel(id: string): Promise<Booking>;
  resendConfirmation(id: string): Promise<Booking>;
  rejectProof(id: string, reason: string): Promise<Booking>;
}

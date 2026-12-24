import type { BookingRepository } from '../repositories/BookingRepository';
import type { Booking, CreateBookingInput } from '../types';
import type { ApiClient } from './ApiClient';
import { isApiError } from './errors';
import { mapApiBooking, toApiCreateBookingBody } from './mappers';
import type { ApiBooking } from './types';
import { assertOwnerWrite } from './writeAccess';

export class ApiBookingRepository implements BookingRepository {
  private readonly client: ApiClient;
  private readonly canWrite: boolean;

  constructor(client: ApiClient, canWrite: boolean) {
    this.client = client;
    this.canWrite = canWrite;
  }

  /** Reception must never receive proof access, even if an older engine leaks it. */
  private redact(booking: Booking): Booking {
    if (this.canWrite) return booking;
    return {
      ...booking,
      paymentProofUrl: null,
      paymentProofExpiresAt: null,
      paymentProofKind: null,
      paymentProofMimeType: null,
      paymentProofReceivedAt: null,
    };
  }

  async list(): Promise<Booking[]> {
    const dtos = await this.client.get<ApiBooking[]>('/api/bookings');
    return (Array.isArray(dtos) ? dtos : []).map((dto) => this.redact(mapApiBooking(dto)));
  }

  async get(id: string): Promise<Booking | null> {
    try {
      const dto = await this.client.get<ApiBooking>(
        `/api/bookings/${encodeURIComponent(id)}`,
      );
      return this.redact(mapApiBooking(dto));
    } catch (error) {
      if (isApiError(error) && error.status === 404) return null;
      throw error;
    }
  }

  async create(input: CreateBookingInput): Promise<Booking> {
    assertOwnerWrite(this.canWrite);
    const dto = await this.client.post<ApiBooking>(
      '/api/bookings',
      toApiCreateBookingBody(input),
    );
    return this.redact(mapApiBooking(dto));
  }

  async confirm(id: string): Promise<Booking> {
    assertOwnerWrite(this.canWrite);
    const dto = await this.client.post<ApiBooking>(
      `/api/bookings/${encodeURIComponent(id)}/confirm`,
    );
    return this.redact(mapApiBooking(dto));
  }

  async cancel(id: string): Promise<Booking> {
    assertOwnerWrite(this.canWrite);
    const dto = await this.client.post<ApiBooking>(
      `/api/bookings/${encodeURIComponent(id)}/cancel`,
    );
    return this.redact(mapApiBooking(dto));
  }

  async rejectProof(id: string, reason: string): Promise<Booking> {
    assertOwnerWrite(this.canWrite);
    const dto = await this.client.post<ApiBooking>(
      `/api/bookings/${encodeURIComponent(id)}/reject-proof`,
      { reason: reason.trim() },
    );
    return this.redact(mapApiBooking(dto));
  }

  async resendConfirmation(id: string): Promise<Booking> {
    assertOwnerWrite(this.canWrite);
    const dto = await this.client.post<ApiBooking>(
      `/api/bookings/${encodeURIComponent(id)}/resend-confirmation`,
    );
    return this.redact(mapApiBooking(dto));
  }
}

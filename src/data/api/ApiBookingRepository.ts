import type { BookingRepository } from '../repositories/BookingRepository';
import type { Booking, CreateBookingInput } from '../types';
import type { ApiClient } from './ApiClient';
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

  async list(): Promise<Booking[]> {
    const dtos = await this.client.get<ApiBooking[]>('/api/bookings');
    return (Array.isArray(dtos) ? dtos : []).map(mapApiBooking);
  }

  async get(id: string): Promise<Booking | null> {
    const all = await this.list();
    return all.find((item) => item.id === id) ?? null;
  }

  async create(input: CreateBookingInput): Promise<Booking> {
    assertOwnerWrite(this.canWrite);
    const dto = await this.client.post<ApiBooking>(
      '/api/bookings',
      toApiCreateBookingBody(input),
    );
    return mapApiBooking(dto);
  }

  async confirm(id: string): Promise<Booking> {
    assertOwnerWrite(this.canWrite);
    const dto = await this.client.post<ApiBooking>(
      `/api/bookings/${encodeURIComponent(id)}/confirm`,
    );
    return mapApiBooking(dto);
  }

  async cancel(id: string): Promise<Booking> {
    assertOwnerWrite(this.canWrite);
    const dto = await this.client.post<ApiBooking>(
      `/api/bookings/${encodeURIComponent(id)}/cancel`,
    );
    return mapApiBooking(dto);
  }

  async resendConfirmation(id: string): Promise<Booking> {
    assertOwnerWrite(this.canWrite);
    const dto = await this.client.post<ApiBooking>(
      `/api/bookings/${encodeURIComponent(id)}/resend-confirmation`,
    );
    return mapApiBooking(dto);
  }
}

import type { ApartmentRepository } from '../repositories/ApartmentRepository';
import type { Apartment, ApartmentInput } from '../types';
import type { ApiClient } from './ApiClient';
import { mapApiApartment, toApiApartmentBody } from './mappers';
import type { ApiApartment } from './types';
import { assertOwnerWrite } from './writeAccess';

export class ApiApartmentRepository implements ApartmentRepository {
  private readonly client: ApiClient;
  private readonly canWrite: boolean;

  constructor(client: ApiClient, canWrite: boolean) {
    this.client = client;
    this.canWrite = canWrite;
  }

  async list(): Promise<Apartment[]> {
    const dtos = await this.client.get<ApiApartment[]>('/api/apartments');
    return (Array.isArray(dtos) ? dtos : []).map(mapApiApartment);
  }

  async create(input: ApartmentInput): Promise<Apartment> {
    assertOwnerWrite(this.canWrite);
    const dto = await this.client.post<ApiApartment>(
      '/api/apartments',
      toApiApartmentBody(input),
    );
    return mapApiApartment(dto);
  }

  async update(id: string, input: ApartmentInput): Promise<Apartment> {
    assertOwnerWrite(this.canWrite);
    const dto = await this.client.put<ApiApartment>(
      `/api/apartments/${encodeURIComponent(id)}`,
      toApiApartmentBody(input),
    );
    return mapApiApartment(dto);
  }

  async delete(id: string): Promise<void> {
    assertOwnerWrite(this.canWrite);
    await this.client.delete<{ ok: boolean }>(`/api/apartments/${encodeURIComponent(id)}`);
  }
}

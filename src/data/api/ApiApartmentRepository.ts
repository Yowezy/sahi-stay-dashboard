import type { ApartmentPhotoUpload, ApartmentRepository } from '../repositories/ApartmentRepository';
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

  private mapWithRole(dto: ApiApartment): Apartment {
    const apartment = mapApiApartment(dto);
    if (this.canWrite) return apartment;
    return {
      ...apartment,
      unitNumber: '',
      buildingOrFloor: '',
        accessCode: '',
        wifiNetworkName: '',
      wifiPassword: '',
      additionalEntryInstructions: '',
    };
  }

  async list(): Promise<Apartment[]> {
    const dtos = await this.client.get<ApiApartment[]>('/api/apartments');
    return (Array.isArray(dtos) ? dtos : []).map((dto) => this.mapWithRole(dto));
  }

  async create(input: ApartmentInput): Promise<Apartment> {
    assertOwnerWrite(this.canWrite);
    const dto = await this.client.post<ApiApartment>(
      '/api/apartments',
      toApiApartmentBody(input),
    );
    return this.mapWithRole(dto);
  }

  async update(id: string, input: ApartmentInput): Promise<Apartment> {
    assertOwnerWrite(this.canWrite);
    const dto = await this.client.put<ApiApartment>(
      `/api/apartments/${encodeURIComponent(id)}`,
      toApiApartmentBody(input),
    );
    return this.mapWithRole(dto);
  }

  async setPhoto(id: string, photo: ApartmentPhotoUpload | null): Promise<string | null> {
    assertOwnerWrite(this.canWrite);
    const path = `/api/apartments/${encodeURIComponent(id)}/photo`;
    const result = photo
      ? await this.client.put<{ ok: boolean; photoUrl: string | null }>(path, photo)
      : await this.client.delete<{ ok: boolean; photoUrl: string | null }>(path);
    return result.photoUrl ?? null;
  }

  async delete(id: string): Promise<void> {
    assertOwnerWrite(this.canWrite);
    await this.client.delete<{ ok: boolean }>(`/api/apartments/${encodeURIComponent(id)}`);
  }
}

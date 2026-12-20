import type { Apartment, ApartmentInput } from '../types';

export interface ApartmentRepository {
  list(): Promise<Apartment[]>;
  create(input: ApartmentInput): Promise<Apartment>;
  update(id: string, input: ApartmentInput): Promise<Apartment>;
  delete(id: string): Promise<void>;
}

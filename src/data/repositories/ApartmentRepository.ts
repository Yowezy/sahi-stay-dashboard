import type { Apartment, ApartmentInput } from '../types';

export interface ApartmentPhotoUpload {
  mimeType: string;
  dataBase64: string;
}

export interface ApartmentRepository {
  list(): Promise<Apartment[]>;
  create(input: ApartmentInput): Promise<Apartment>;
  update(id: string, input: ApartmentInput): Promise<Apartment>;
  delete(id: string): Promise<void>;
  /** Uploads or removes (null) the apartment photo; returns its display URL. */
  setPhoto(id: string, photo: ApartmentPhotoUpload | null): Promise<string | null>;
}

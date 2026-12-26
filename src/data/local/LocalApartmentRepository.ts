import { ApiError } from '../api/errors';
import { RecordInUseError, RecordNotFoundError } from '../errors';
import { isValidLocationUrl } from '../../shared/validation';
import type { ApartmentPhotoUpload, ApartmentRepository } from '../repositories/ApartmentRepository';
import type { Apartment, ApartmentInput } from '../types';
import { isBlockingBookingStatus } from '../bookingStatus';
import type { LocalDatabase } from './LocalDatabase';

function newApartmentId(): string {
  return `apt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeInput(input: ApartmentInput) {
  if (!isValidLocationUrl(input.locationUrl)) {
    throw new ApiError(400, 'invalid_location_url');
  }
  return {
    name: input.name.trim(),
    city: input.city.trim(),
    district: input.district.trim(),
    locationUrl: input.locationUrl.trim(),
    pricePerNightSar: input.pricePerNightSar,
    maxGuests: input.maxGuests,
    bedrooms: input.bedrooms,
    bathrooms: input.bathrooms,
    blockedDates: [...new Set(input.blockedDates)].sort(),
    unitNumber: input.unitNumber.trim(),
    buildingOrFloor: input.buildingOrFloor.trim(),
    accessCode: input.accessCode.trim(),
    wifiNetworkName: input.wifiNetworkName.trim(),
    wifiPassword: input.wifiPassword.trim(),
    additionalEntryInstructions: input.additionalEntryInstructions.trim(),
  };
}

export class LocalApartmentRepository implements ApartmentRepository {
  private readonly db: LocalDatabase;

  constructor(db: LocalDatabase) {
    this.db = db;
  }

  async list(): Promise<Apartment[]> {
    return this.db.read((snapshot) => snapshot.apartments);
  }

  async create(input: ApartmentInput): Promise<Apartment> {
    return this.db.mutate((draft) => {
      const apartment: Apartment = {
        ...normalizeInput(input),
        id: newApartmentId(),
        stayId: draft.settings.stayId,
        photoUrl: null,
        createdAt: this.db.nowIso(),
      };
      draft.apartments.push(apartment);
      return apartment;
    });
  }

  async update(id: string, input: ApartmentInput): Promise<Apartment> {
    return this.db.mutate((draft) => {
      const index = draft.apartments.findIndex((item) => item.id === id);
      if (index === -1) throw new RecordNotFoundError('Apartment');
      const existing = draft.apartments[index];
      const updated: Apartment = {
        ...existing,
        ...normalizeInput(input),
        id: existing.id,
        stayId: existing.stayId,
        createdAt: existing.createdAt,
      };
      draft.apartments[index] = updated;
      return updated;
    });
  }

  async setPhoto(id: string, photo: ApartmentPhotoUpload | null): Promise<string | null> {
    return this.db.mutate((draft) => {
      const apartment = draft.apartments.find((item) => item.id === id);
      if (!apartment) throw new RecordNotFoundError('Apartment');
      apartment.photoUrl = photo
        ? `data:${photo.mimeType};base64,${photo.dataBase64}`
        : null;
      return apartment.photoUrl;
    });
  }

  async delete(id: string): Promise<void> {
    this.db.mutate((draft) => {
      const apartment = draft.apartments.find((item) => item.id === id);
      if (!apartment) throw new RecordNotFoundError('Apartment');

      const today = this.db.today();
      const upcomingCount = draft.bookings.filter(
        (booking) =>
          booking.apartmentId === id &&
          booking.checkOut >= today &&
          isBlockingBookingStatus(booking.status),
      ).length;
      if (upcomingCount > 0) throw new RecordInUseError('apartment', upcomingCount);

      draft.apartments = draft.apartments.filter((item) => item.id !== id);
      draft.coordinators = draft.coordinators.map((coordinator) => ({
        ...coordinator,
        apartmentIds: coordinator.apartmentIds.filter((apartmentId) => apartmentId !== id),
      }));
    });
  }
}

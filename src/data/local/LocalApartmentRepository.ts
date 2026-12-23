import { ApiError } from '../api/errors';
import { RecordInUseError, RecordNotFoundError } from '../errors';
import { isValidCoordinatePair } from '../../shared/validation';
import type { ApartmentRepository } from '../repositories/ApartmentRepository';
import type { Apartment, ApartmentInput } from '../types';
import { isBlockingBookingStatus } from '../bookingStatus';
import type { LocalDatabase } from './LocalDatabase';

function newApartmentId(): string {
  return `apt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeCoordinates(input: ApartmentInput): {
  latitude: number | null;
  longitude: number | null;
} {
  const latitude = input.latitude;
  const longitude = input.longitude;
  if (latitude === null && longitude === null) return { latitude: null, longitude: null };
  if (
    typeof latitude !== 'number' ||
    typeof longitude !== 'number' ||
    !isValidCoordinatePair(latitude, longitude)
  ) {
    throw new ApiError(400, 'invalid_coordinates');
  }
  return { latitude, longitude };
}

function normalizeInput(input: ApartmentInput) {
  return {
    name: input.name.trim(),
    city: input.city.trim(),
    district: input.district.trim(),
    locationUrl: input.locationUrl.trim(),
    pricePerNightSar: input.pricePerNightSar,
    maxGuests: input.maxGuests,
    bedrooms: input.bedrooms,
    bathrooms: input.bathrooms,
    notes: input.notes.trim(),
    blockedDates: [...new Set(input.blockedDates)].sort(),
    ...normalizeCoordinates(input),
    unitNumber: input.unitNumber.trim(),
    buildingOrFloor: input.buildingOrFloor.trim(),
    entryMethod: input.entryMethod.trim(),
    accessCode: input.accessCode.trim(),
    parkingInstructions: input.parkingInstructions.trim(),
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

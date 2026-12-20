import { RecordInUseError, RecordNotFoundError } from '../errors';
import type { CoordinatorRepository } from '../repositories/CoordinatorRepository';
import type { Coordinator, CoordinatorInput } from '../types';
import { isBlockingBookingStatus } from '../bookingStatus';
import type { LocalDatabase } from './LocalDatabase';

function newCoordinatorId(): string {
  return `coord-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeInput(input: CoordinatorInput) {
  return {
    name: input.name.trim(),
    phone: input.phone.trim(),
    role: input.role.trim(),
    apartmentIds: [...new Set(input.apartmentIds)],
    notes: input.notes.trim(),
  };
}

export class LocalCoordinatorRepository implements CoordinatorRepository {
  private readonly db: LocalDatabase;

  constructor(db: LocalDatabase) {
    this.db = db;
  }

  async list(): Promise<Coordinator[]> {
    return this.db.read((snapshot) => snapshot.coordinators);
  }

  async create(input: CoordinatorInput): Promise<Coordinator> {
    return this.db.mutate((draft) => {
      const coordinator: Coordinator = {
        ...normalizeInput(input),
        id: newCoordinatorId(),
        stayId: draft.settings.stayId,
        createdAt: this.db.nowIso(),
      };
      draft.coordinators.push(coordinator);
      return coordinator;
    });
  }

  async update(id: string, input: CoordinatorInput): Promise<Coordinator> {
    return this.db.mutate((draft) => {
      const index = draft.coordinators.findIndex((item) => item.id === id);
      if (index === -1) throw new RecordNotFoundError('Coordinator');
      const existing = draft.coordinators[index];
      const updated: Coordinator = {
        ...existing,
        ...normalizeInput(input),
        id: existing.id,
        stayId: existing.stayId,
        createdAt: existing.createdAt,
      };
      draft.coordinators[index] = updated;
      return updated;
    });
  }

  async delete(id: string): Promise<void> {
    this.db.mutate((draft) => {
      const coordinator = draft.coordinators.find((item) => item.id === id);
      if (!coordinator) throw new RecordNotFoundError('Coordinator');

      const today = this.db.today();
      const upcomingCount = draft.bookings.filter(
        (booking) =>
          booking.coordinatorId === id &&
          booking.checkOut >= today &&
          isBlockingBookingStatus(booking.status),
      ).length;
      if (upcomingCount > 0) throw new RecordInUseError('coordinator', upcomingCount);

      draft.coordinators = draft.coordinators.filter((item) => item.id !== id);
    });
  }
}

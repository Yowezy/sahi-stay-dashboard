import { createSeedData, SCHEMA_VERSION } from '../seed';
import { todayRiyadh } from '../time';
import type {
  Apartment,
  Booking,
  BotMessage,
  Coordinator,
  StaySettings,
  Subscription,
  WhatsAppConnection,
} from '../types';

export const STORAGE_KEY = 'sahi-stay-dashboard';

export interface DatabaseSnapshot {
  schemaVersion: number;
  seedDate: string;
  apartments: Apartment[];
  coordinators: Coordinator[];
  bookings: Booking[];
  settings: StaySettings;
  subscription: Subscription;
  botMessages?: BotMessage[];
  whatsapp: WhatsAppConnection;
}

export interface LocalDatabaseOptions {
  storage?: Storage;
  /** Optional fixed Riyadh date (YYYY-MM-DD) for deterministic tests. */
  today?: string;
  now?: () => Date;
}

function clone<T>(value: T): T {
  // Mutators may return void (undefined); keeping that intact avoids a JSON parse error.
  if (value === undefined) return value;
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Fills fields that may be missing from snapshots saved by an older build. */
function normalizeSnapshot(snapshot: DatabaseSnapshot): DatabaseSnapshot {
  snapshot.apartments = (Array.isArray(snapshot.apartments) ? snapshot.apartments : []).map(
    (apartment) => ({
      ...apartment,
      blockedDates: Array.isArray(apartment.blockedDates) ? apartment.blockedDates : [],
      notes: typeof apartment.notes === 'string' ? apartment.notes : '',
      unitNumber: typeof apartment.unitNumber === 'string' ? apartment.unitNumber : '',
      buildingOrFloor: typeof apartment.buildingOrFloor === 'string' ? apartment.buildingOrFloor : '',
      entryMethod: typeof apartment.entryMethod === 'string' ? apartment.entryMethod : '',
      accessCode: typeof apartment.accessCode === 'string' ? apartment.accessCode : '',
      parkingInstructions:
        typeof apartment.parkingInstructions === 'string' ? apartment.parkingInstructions : '',
      wifiNetworkName: typeof apartment.wifiNetworkName === 'string' ? apartment.wifiNetworkName : '',
      wifiPassword: typeof apartment.wifiPassword === 'string' ? apartment.wifiPassword : '',
      additionalEntryInstructions:
        typeof apartment.additionalEntryInstructions === 'string'
          ? apartment.additionalEntryInstructions
          : '',
    }),
  );
  snapshot.coordinators = (Array.isArray(snapshot.coordinators) ? snapshot.coordinators : []).map(
    (coordinator) => ({
      ...coordinator,
      apartmentIds: Array.isArray(coordinator.apartmentIds) ? coordinator.apartmentIds : [],
      notes: typeof coordinator.notes === 'string' ? coordinator.notes : '',
    }),
  );
  snapshot.bookings = Array.isArray(snapshot.bookings) ? snapshot.bookings : [];
  const settings = snapshot.settings;
  settings.staffHandoffEnabled = settings.staffHandoffEnabled === true;
  snapshot.whatsapp = snapshot.whatsapp ?? {
    status: settings.whatsappStatus ?? 'disconnected',
    phoneNumber: settings.whatsappNumber ?? '',
    connectedAt: null,
    pairingCode: null,
    qrPayload: null,
  };
  return snapshot;
}

function isSnapshot(value: unknown): value is DatabaseSnapshot {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<DatabaseSnapshot>;
  return (
    candidate.schemaVersion === SCHEMA_VERSION &&
    Array.isArray(candidate.apartments) &&
    Array.isArray(candidate.coordinators) &&
    Array.isArray(candidate.bookings) &&
    !!candidate.settings &&
    !!candidate.subscription
  );
}

/**
 * Small localStorage-backed store shared by the local repositories.
 * Every mutation works on a copy first, so failed writes leave state intact.
 */
export class LocalDatabase {
  private snapshot: DatabaseSnapshot;
  private readonly storage: Storage;
  private readonly fixedToday: string | undefined;
  private readonly nowProvider: () => Date;

  constructor(options: LocalDatabaseOptions = {}) {
    this.storage = options.storage ?? window.localStorage;
    this.fixedToday = options.today;
    this.nowProvider = options.now ?? (() => new Date());
    this.snapshot = this.load();
  }

  private load(): DatabaseSnapshot {
    const today = this.today();
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (isSnapshot(parsed)) return normalizeSnapshot(parsed);
      }
    } catch {
      // Corrupt or inaccessible storage: fall back to a fresh demo seed.
    }
    const seed = createSeedData(today);
    const snapshot: DatabaseSnapshot = {
      schemaVersion: SCHEMA_VERSION,
      seedDate: today,
      ...seed,
    };
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Storage may be unavailable (private mode); keep working in memory.
    }
    return snapshot;
  }

  private persist(): void {
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.snapshot));
    } catch {
      // Ignore quota/private-mode errors; in-memory state remains valid.
    }
  }

  now(): Date {
    return this.nowProvider();
  }

  nowIso(): string {
    return this.now().toISOString();
  }

  today(): string {
    return this.fixedToday ?? todayRiyadh(this.now());
  }

  read<T>(selector: (snapshot: DatabaseSnapshot) => T): T {
    return clone(selector(this.snapshot));
  }

  mutate<T>(mutator: (draft: DatabaseSnapshot) => T): T {
    const draft = clone(this.snapshot);
    const result = mutator(draft);
    this.snapshot = draft;
    this.persist();
    return clone(result);
  }
}

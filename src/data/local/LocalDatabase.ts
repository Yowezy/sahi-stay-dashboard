import { reconcileBotMessages } from '../botMessages';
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

/** Keeps explicit coordinates only when both values form a valid pair. */
function normalizeStoredCoordinates(apartment: Apartment): {
  latitude: number | null;
  longitude: number | null;
} {
  const latitude = apartment.latitude;
  const longitude = apartment.longitude;
  if (
    typeof latitude !== 'number' ||
    typeof longitude !== 'number' ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return { latitude: null, longitude: null };
  }
  return { latitude, longitude };
}

/** Fills fields that may be missing from snapshots saved by an older build. */
function normalizeSnapshot(snapshot: DatabaseSnapshot): DatabaseSnapshot {
  snapshot.apartments = (Array.isArray(snapshot.apartments) ? snapshot.apartments : []).map(
    (apartment) => ({
      ...apartment,
      blockedDates: Array.isArray(apartment.blockedDates) ? apartment.blockedDates : [],
      notes: typeof apartment.notes === 'string' ? apartment.notes : '',
      ...normalizeStoredCoordinates(apartment),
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
  snapshot.bookings = (Array.isArray(snapshot.bookings) ? snapshot.bookings : []).map((booking) => {
    const status = booking.status;
    const paymentStatus =
      booking.paymentStatus === 'unpaid' ||
      booking.paymentStatus === 'claimed' ||
      booking.paymentStatus === 'paid'
        ? booking.paymentStatus
        : status === 'confirmed'
          ? 'paid'
          : 'unpaid';
    const delivery =
      booking.confirmationDelivery === 'sent' ||
      booking.confirmationDelivery === 'pending' ||
      booking.confirmationDelivery === 'failed' ||
      booking.confirmationDelivery === 'not_sent'
        ? booking.confirmationDelivery
        : null;
    return {
      ...booking,
      paymentStatus,
      holdExpiresAt: typeof booking.holdExpiresAt === 'string' ? booking.holdExpiresAt : null,
      confirmationDelivery: delivery,
    };
  });
  const settings = snapshot.settings;
  const cleanedSettings: StaySettings & { location?: string; mapsUrl?: string } = settings;
  delete cleanedSettings.location;
  delete cleanedSettings.mapsUrl;
  settings.staffHandoffEnabled = settings.staffHandoffEnabled === true;
  const storedOwnerAlertNumber =
    typeof settings.ownerAlertNumber === 'string' ? settings.ownerAlertNumber : '';
  const storedAlertPhone = typeof settings.alertPhone === 'string' ? settings.alertPhone : '';
  settings.ownerPhone =
    typeof settings.ownerPhone === 'string' ? settings.ownerPhone : storedOwnerAlertNumber;
  settings.alertPhoneConfigured =
    typeof settings.alertPhoneConfigured === 'boolean'
      ? settings.alertPhoneConfigured
      : Boolean(storedAlertPhone || storedOwnerAlertNumber);
  settings.alertPhone = settings.alertPhoneConfigured
    ? storedAlertPhone || storedOwnerAlertNumber
    : '';
  settings.ownerAlertNumber = settings.alertPhone || settings.ownerPhone;
  settings.bankName = typeof settings.bankName === 'string' ? settings.bankName : '';
  settings.accountName = typeof settings.accountName === 'string' ? settings.accountName : '';
  settings.iban = typeof settings.iban === 'string' ? settings.iban : '';
  snapshot.botMessages = reconcileBotMessages(snapshot.botMessages);
  snapshot.whatsapp = snapshot.whatsapp ?? {
    status: settings.whatsappStatus ?? 'disconnected',
    phoneNumber: settings.whatsappNumber ?? '',
    connectedAt: null,
    pairingCode: null,
    qrPayload: null,
    qrStatus:
      settings.whatsappStatus === 'connected'
        ? 'connected'
        : settings.whatsappStatus === 'pending' || settings.whatsappStatus === 'connecting'
          ? 'waiting'
          : settings.whatsappStatus === 'unknown'
            ? 'unknown'
            : 'disconnected',
  };
  const storedQrStatus =
    typeof snapshot.whatsapp.qrStatus === 'string'
      ? snapshot.whatsapp.qrStatus.trim().toLowerCase()
      : '';
  if (storedQrStatus === 'available') {
    snapshot.whatsapp.qrStatus = 'waiting';
  } else if (storedQrStatus === 'none') {
    snapshot.whatsapp.qrStatus = 'disconnected';
  } else if (
    storedQrStatus !== 'connected' &&
    storedQrStatus !== 'waiting' &&
    storedQrStatus !== 'disconnected' &&
    storedQrStatus !== 'unknown'
  ) {
    snapshot.whatsapp.qrStatus =
      snapshot.whatsapp.status === 'connected'
        ? 'connected'
        : snapshot.whatsapp.status === 'pending' || snapshot.whatsapp.status === 'connecting'
          ? 'waiting'
          : snapshot.whatsapp.status === 'unknown'
            ? 'unknown'
            : 'disconnected';
  }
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

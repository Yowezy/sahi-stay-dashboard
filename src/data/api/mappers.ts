import type {
  Apartment,
  ApartmentInput,
  Booking,
  BookingSource,
  BookingStatus,
  Coordinator,
  CoordinatorInput,
  CreateBookingInput,
  StaySettings,
  StaySettingsUpdate,
  Subscription,
  WhatsAppConnection,
  WhatsAppConnectionStatus,
} from '../types';
import type {
  ApiApartment,
  ApiApartmentWriteBody,
  ApiBooking,
  ApiBookingStatus,
  ApiCoordinator,
  ApiCoordinatorWriteBody,
  ApiCreateBookingBody,
  ApiStay,
  ApiStayUpdateBody,
  ApiSubscription,
  ApiWhatsAppConnection,
  ApiWhatsAppStatus,
} from './types';

function normalizeText(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function normalizeStringList(value: unknown, maxItems: number): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
    if (result.length >= maxItems) break;
  }
  return result;
}

function normalizeNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function addDaysLocal(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number);
  if (!year || !month || !day) return date;
  const next = new Date(Date.UTC(year, month - 1, day + days, 12));
  const y = next.getUTCFullYear();
  const m = String(next.getUTCMonth() + 1).padStart(2, '0');
  const d = String(next.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function mapApiApartment(dto: ApiApartment): Apartment {
  return {
    id: dto.id,
    stayId: dto.stayId,
    name: dto.name,
    city: normalizeText(dto.city),
    district: normalizeText(dto.district),
    locationUrl: normalizeText(dto.locationUrl),
    pricePerNightSar: normalizeNumber(dto.pricePerNightSar),
    maxGuests: normalizeNumber(dto.maxGuests),
    bedrooms: normalizeNumber(dto.bedrooms),
    bathrooms: normalizeNumber(dto.bathrooms),
    notes: normalizeText(dto.notes),
    blockedDates: normalizeStringList(dto.blockedDates, 366),
    unitNumber: normalizeText(dto.unitNumber),
    buildingOrFloor: normalizeText(dto.buildingOrFloor),
    entryMethod: normalizeText(dto.entryMethod),
    accessCode: normalizeText(dto.accessCode),
    parkingInstructions: normalizeText(dto.parkingInstructions),
    wifiNetworkName: normalizeText(dto.wifiNetworkName),
    wifiPassword: normalizeText(dto.wifiPassword),
    additionalEntryInstructions: normalizeText(dto.additionalEntryInstructions),
    createdAt: normalizeText(dto.createdAt),
  };
}

export function toApiApartmentBody(input: ApartmentInput): ApiApartmentWriteBody {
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

export function mapApiCoordinator(dto: ApiCoordinator): Coordinator {
  return {
    id: dto.id,
    stayId: dto.stayId,
    name: dto.name,
    phone: normalizeText(dto.phone),
    role: normalizeText(dto.role),
    apartmentIds: normalizeStringList(dto.apartmentIds, 200),
    notes: normalizeText(dto.notes),
    createdAt: normalizeText(dto.createdAt),
  };
}

export function toApiCoordinatorBody(input: CoordinatorInput): ApiCoordinatorWriteBody {
  return {
    name: input.name.trim(),
    phone: input.phone.trim(),
    role: input.role.trim(),
    apartmentIds: [...new Set(input.apartmentIds)],
    notes: input.notes.trim(),
  };
}

function mapBookingStatus(status: ApiBookingStatus): BookingStatus {
  if (status === 'confirmed') return 'confirmed';
  if (status === 'cancelled') return 'cancelled';
  return 'awaiting-payment';
}

function mapBookingSource(source: ApiBooking['source']): BookingSource {
  return source === 'manual' ? 'manual' : 'whatsapp';
}

export function mapApiBooking(dto: ApiBooking): Booking {
  return {
    id: dto.id,
    stayId: dto.stayId,
    reference: dto.reference,
    guestName: dto.guestName,
    guestPhone: dto.guestPhone,
    apartmentId: dto.apartmentId,
    apartmentName: normalizeText(dto.apartmentName),
    checkIn: dto.checkIn,
    checkOut: dto.checkOut,
    nights: normalizeNumber(dto.nights),
    totalSar: normalizeNumber(dto.totalSar),
    status: mapBookingStatus(dto.status),
    paymentProofUrl: dto.paymentProofUrl ? dto.paymentProofUrl : null,
    source: mapBookingSource(dto.source),
    coordinatorId: dto.coordinatorId ?? null,
    coordinatorName: normalizeText(dto.coordinatorName),
    notes: normalizeText(dto.notes),
    createdAt: normalizeText(dto.createdAt),
    updatedAt: normalizeText(dto.updatedAt) || normalizeText(dto.createdAt),
  };
}

export function toApiCreateBookingBody(input: CreateBookingInput): ApiCreateBookingBody {
  return {
    guestName: input.guestName.trim(),
    guestPhone: input.guestPhone.trim(),
    apartmentId: input.apartmentId,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    coordinatorId: input.coordinatorId ?? null,
    notes: input.notes?.trim() ?? '',
  };
}

function mapWhatsAppStatus(status: ApiWhatsAppStatus): WhatsAppConnectionStatus {
  if (status === 'connected' || status === 'connecting' || status === 'pending') return status;
  return 'disconnected';
}

export function mapApiStay(dto: ApiStay): StaySettings {
  return {
    stayId: dto.id,
    stayName: dto.name,
    city: normalizeText(dto.city),
    description: normalizeText(dto.description),
    location: normalizeText(dto.location),
    mapsUrl: normalizeText(dto.mapsUrl),
    ownerAlertNumber: normalizeText(dto.ownerPhone),
    supportPhone: normalizeText(dto.supportPhone),
    checkInTime: normalizeText(dto.checkInTime) || '15:00',
    checkOutTime: normalizeText(dto.checkOutTime) || '12:00',
    paymentInstructions: normalizeText(dto.paymentInstructions),
    whatsappStatus: mapWhatsAppStatus(dto.whatsappStatus),
    whatsappNumber: normalizeText(dto.whatsappNumber),
    staffHandoffEnabled: dto.staffHandoffEnabled === true,
  };
}

export function toApiStayBody(input: StaySettingsUpdate): ApiStayUpdateBody {
  return {
    name: input.stayName.trim(),
    city: input.city.trim(),
    description: input.description.trim(),
    location: input.location.trim(),
    mapsUrl: input.mapsUrl.trim(),
    supportPhone: input.supportPhone.trim(),
    checkInTime: input.checkInTime,
    checkOutTime: input.checkOutTime,
    paymentInstructions: input.paymentInstructions.trim(),
    staffHandoffEnabled: input.staffHandoffEnabled === true,
  };
}

export function mapApiWhatsAppConnection(dto: ApiWhatsAppConnection): WhatsAppConnection {
  const pairingCode = normalizeText(dto.pairingCode).trim();
  const qrPayload = normalizeText(dto.qrPayload).trim();
  return {
    status: mapWhatsAppStatus(dto.status),
    phoneNumber: normalizeText(dto.phoneNumber),
    connectedAt: dto.connectedAt ?? null,
    pairingCode: pairingCode || null,
    qrPayload: qrPayload || null,
  };
}

export function mapApiSubscription(dto: ApiSubscription): Subscription {
  return {
    stayId: dto.stayId,
    planName: 'الباقة التأسيسية',
    monthlyPriceSar: dto.planSar,
    lockedMonths: 12,
    upfrontMonths: 3,
    upfrontTotalSar: dto.upfrontSar,
    setupFeeWaived: true,
    status: dto.status,
    trialEndsAt: dto.trialEndsAt,
    priceLockedUntil: dto.priceLockedUntil,
  };
}

/** Converts an inclusive blocked range [startDate, endDate] into night keys. */
export function blockedDatesFromRange(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  let cursor = startDate;
  for (let i = 0; i < 366 && cursor <= endDate; i += 1) {
    dates.push(cursor);
    cursor = addDaysLocal(cursor, 1);
  }
  return dates;
}

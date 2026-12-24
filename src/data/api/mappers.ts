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
  WhatsAppQrStatus,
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

function normalizeCoordinates(
  latitude: unknown,
  longitude: unknown,
): { latitude: number | null; longitude: number | null } {
  if (typeof latitude !== 'number' || typeof longitude !== 'number') {
    return { latitude: null, longitude: null };
  }
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return { latitude: null, longitude: null };
  }
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return { latitude: null, longitude: null };
  }
  return { latitude, longitude };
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
  const coordinates = normalizeCoordinates(dto.latitude, dto.longitude);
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
    latitude: coordinates.latitude,
    longitude: coordinates.longitude,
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
    latitude: normalizeCoordinates(input.latitude, input.longitude).latitude,
    longitude: normalizeCoordinates(input.latitude, input.longitude).longitude,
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
  if (status === 'expired') return 'expired';
  return 'awaiting-payment';
}

function mapPaymentStatus(value: unknown, status: BookingStatus): Booking['paymentStatus'] {
  if (value === 'unpaid' || value === 'claimed' || value === 'paid') return value;
  if (status === 'confirmed') return 'paid';
  return 'unpaid';
}

function mapConfirmationDelivery(value: unknown): Booking['confirmationDelivery'] {
  if (value === 'sent' || value === 'pending' || value === 'failed' || value === 'not_sent') {
    return value;
  }
  return null;
}

function mapBookingSource(source: ApiBooking['source']): BookingSource {
  return source === 'manual' ? 'manual' : 'whatsapp';
}

export function mapApiBooking(dto: ApiBooking): Booking {
  const status = mapBookingStatus(dto.status);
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
    status,
    paymentStatus: mapPaymentStatus(dto.paymentStatus, status),
    holdExpiresAt: normalizeText(dto.holdExpiresAt) || null,
    confirmationDelivery: mapConfirmationDelivery(dto.confirmationDelivery),
    paymentProofUrl: dto.paymentProofUrl ? dto.paymentProofUrl : null,
    paymentClaimedAt: normalizeText(dto.paymentClaimedAt) || null,
    paymentProofExpiresAt: normalizeText(dto.paymentProofExpiresAt) || null,
    paymentProofKind:
      dto.paymentProofKind === 'image' || dto.paymentProofKind === 'document'
        ? dto.paymentProofKind
        : null,
    paymentProofMimeType: normalizeText(dto.paymentProofMimeType) || null,
    paymentProofReceivedAt: normalizeText(dto.paymentProofReceivedAt) || null,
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
    ...(input.status === 'confirmed' ? { status: 'confirmed' as const } : {}),
  };
}

function mapWhatsAppStatus(status: ApiWhatsAppStatus): WhatsAppConnectionStatus {
  if ((status as string) === 'working') return 'connected';
  if (status === 'connected' || status === 'connecting' || status === 'pending' ||
      status === 'disconnected' || status === 'unknown') {
    return status;
  }
  return 'unknown';
}

function mapQrStatus(value: unknown, status: WhatsAppConnectionStatus): WhatsAppQrStatus {
  const raw = normalizeText(value).trim().toLowerCase();
  if (raw === 'connected') return 'connected';
  if (raw === 'waiting' || raw === 'available') return 'waiting';
  if (raw === 'disconnected' || raw === 'none') return 'disconnected';
  if (raw === 'unknown') return 'unknown';
  if (!raw) {
    if (status === 'connected') return 'connected';
    if (status === 'pending' || status === 'connecting') return 'waiting';
    if (status === 'disconnected') return 'disconnected';
  }
  return 'unknown';
}

export function mapApiStay(dto: ApiStay): StaySettings {
  const ownerPhone = normalizeText(dto.ownerPhone);
  const rawAlertPhone = normalizeText(dto.ownerAlertNumber);
  // The frozen alertPhoneConfigured flag is authoritative. Only the configured
  // alertPhone belongs in the editable draft; ownerAlertNumber remains the
  // effective recipient (configured value or read-only ownerPhone fallback).
  const alertPhoneConfigured =
    typeof dto.alertPhoneConfigured === 'boolean'
      ? dto.alertPhoneConfigured
      : Boolean(rawAlertPhone.trim() && rawAlertPhone.trim() !== ownerPhone.trim());
  return {
    stayId: dto.id,
    stayName: dto.name,
    city: normalizeText(dto.city),
    description: normalizeText(dto.description),
    ownerPhone,
    ownerAlertNumber: rawAlertPhone || ownerPhone,
    alertPhone: alertPhoneConfigured ? rawAlertPhone : '',
    alertPhoneConfigured,
    supportPhone: normalizeText(dto.supportPhone),
    checkInTime: normalizeText(dto.checkInTime) || '15:00',
    checkOutTime: normalizeText(dto.checkOutTime) || '12:00',
    paymentInstructions: normalizeText(dto.paymentInstructions),
    bankName: normalizeText(dto.bankName),
    accountName: normalizeText(dto.accountName),
    iban: normalizeText(dto.iban),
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
    supportPhone: input.supportPhone.trim(),
    ownerAlertNumber: input.alertPhone.trim(),
    checkInTime: input.checkInTime,
    checkOutTime: input.checkOutTime,
    paymentInstructions: input.paymentInstructions.trim(),
    bankName: input.bankName.trim(),
    accountName: input.accountName.trim(),
    iban: input.iban.replace(/[\s-]/g, '').toUpperCase(),
    staffHandoffEnabled: input.staffHandoffEnabled === true,
  };
}

export function mapApiWhatsAppConnection(dto: ApiWhatsAppConnection): WhatsAppConnection {
  const pairingCode = normalizeText(dto.pairingCode).trim();
  const qrPayload = normalizeText(dto.qrPayload).trim();
  const status = mapWhatsAppStatus(dto.status);
  return {
    status,
    phoneNumber: normalizeText(dto.phoneNumber),
    connectedAt: dto.connectedAt ?? null,
    pairingCode: pairingCode || null,
    qrPayload: qrPayload || null,
    qrStatus: mapQrStatus(dto.qrStatus, status),
  };
}

function positiveNumberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

export function mapApiSubscription(dto: ApiSubscription): Subscription {
  return {
    stayId: dto.stayId,
    planName: 'اشتراك Stay',
    monthlyPriceSar: positiveNumberOrNull(dto.planSar),
    lockedMonths: null,
    upfrontMonths: null,
    upfrontTotalSar: positiveNumberOrNull(dto.upfrontSar),
    setupFeeWaived: null,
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

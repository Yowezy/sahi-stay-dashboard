/** Shared domain types for the SAHI STAY dashboard. */

export type DayKey = 'sat' | 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri';

export type BookingStatus = 'awaiting-payment' | 'confirmed' | 'cancelled';
export type BookingSource = 'whatsapp' | 'manual';

export interface Apartment {
  id: string;
  stayId: string;
  name: string;
  city: string;
  district: string;
  /** Google Maps link guests use to find the apartment. */
  locationUrl: string;
  pricePerNightSar: number;
  maxGuests: number;
  bedrooms: number;
  bathrooms: number;
  notes: string;
  /** YYYY-MM-DD nights the owner manually closed (check-in dates). */
  blockedDates: string[];
  /** Per-apartment entry details for confirmed guests (stored/edited only). */
  unitNumber: string;
  buildingOrFloor: string;
  entryMethod: string;
  accessCode: string;
  parkingInstructions: string;
  wifiNetworkName: string;
  wifiPassword: string;
  additionalEntryInstructions: string;
  createdAt: string;
}

export type ApartmentInput = Pick<
  Apartment,
  | 'name'
  | 'city'
  | 'district'
  | 'locationUrl'
  | 'pricePerNightSar'
  | 'maxGuests'
  | 'bedrooms'
  | 'bathrooms'
  | 'notes'
  | 'blockedDates'
  | 'unitNumber'
  | 'buildingOrFloor'
  | 'entryMethod'
  | 'accessCode'
  | 'parkingInstructions'
  | 'wifiNetworkName'
  | 'wifiPassword'
  | 'additionalEntryInstructions'
>;

export interface Booking {
  id: string;
  stayId: string;
  reference: string;
  guestName: string;
  guestPhone: string;
  apartmentId: string;
  /** Snapshot kept so history stays readable if the apartment is later edited. */
  apartmentName: string;
  /** YYYY-MM-DD check-in date in Asia/Riyadh. */
  checkIn: string;
  /** YYYY-MM-DD check-out date in Asia/Riyadh (exclusive night boundary). */
  checkOut: string;
  nights: number;
  totalSar: number;
  status: BookingStatus;
  /** Owner-uploaded transfer receipt; mock placeholder URL in the demo. */
  paymentProofUrl: string | null;
  source: BookingSource;
  coordinatorId: string | null;
  coordinatorName: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateBookingInput {
  guestName: string;
  guestPhone: string;
  apartmentId: string;
  checkIn: string;
  checkOut: string;
  status?: BookingStatus;
  source: BookingSource;
  coordinatorId?: string | null;
  notes?: string;
  paymentProofUrl?: string | null;
}

export interface Coordinator {
  id: string;
  stayId: string;
  name: string;
  phone: string;
  role: string;
  /** Apartments this coordinator handles; empty = all apartments. */
  apartmentIds: string[];
  notes: string;
  createdAt: string;
}

export type CoordinatorInput = Pick<
  Coordinator,
  'name' | 'phone' | 'role' | 'apartmentIds' | 'notes'
>;

export type WhatsAppConnectionStatus =
  | 'connected'
  | 'connecting'
  | 'pending'
  | 'disconnected';

export interface StaySettings {
  stayId: string;
  stayName: string;
  city: string;
  description: string;
  location: string;
  mapsUrl: string;
  /** Read-only owner alert number managed by the WhatsApp engine. */
  ownerAlertNumber: string;
  /** Guest-facing support number. */
  supportPhone: string;
  /** HH:mm in 24-hour format, Asia/Riyadh local time. */
  checkInTime: string;
  /** HH:mm in 24-hour format, Asia/Riyadh local time. */
  checkOutTime: string;
  paymentInstructions: string;
  /** Read-only operational status owned by the WhatsApp engine. */
  whatsappStatus: WhatsAppConnectionStatus;
  whatsappNumber: string;
  /** Whether guest conversations are handed off to a staff member. Defaults to off. */
  staffHandoffEnabled: boolean;
}

/** Editable settings only; owner phone / WhatsApp fields are read-only on the engine. */
export type StaySettingsUpdate = Pick<
  StaySettings,
  | 'stayName'
  | 'city'
  | 'description'
  | 'location'
  | 'mapsUrl'
  | 'supportPhone'
  | 'checkInTime'
  | 'checkOutTime'
  | 'paymentInstructions'
  | 'staffHandoffEnabled'
>;

export interface WhatsAppConnection {
  status: WhatsAppConnectionStatus;
  phoneNumber: string;
  /** ISO timestamp when the current session connected; null when not connected. */
  connectedAt: string | null;
  /** 8-character pairing code shown while pending. */
  pairingCode: string | null;
  /** Payload encoded into the pairing QR (never rendered as a screenshot). */
  qrPayload: string | null;
}

export type BotMessageKey =
  | 'greeting'
  | 'ask_dates'
  | 'booking_received'
  | 'booking_confirmed'
  | 'payment_reminder'
  | 'payment_received'
  | 'check_in_instructions'
  | 'cancelled'
  | 'no_availability'
  | 'staff_handoff'
  | 'thanks_goodbye';

export interface BotMessage {
  key: BotMessageKey;
  label: string;
  defaultTemplate: string;
  template: string;
  isModified: boolean;
  variables: string[];
  requiredVariables: string[];
  updatedBy: string | null;
  updatedAt: string | null;
}

export type SubscriptionStatus = 'active' | 'trial' | 'past_due' | 'cancelled';

export interface Subscription {
  stayId: string;
  planName: string;
  monthlyPriceSar: number;
  lockedMonths: number;
  upfrontMonths: number;
  upfrontTotalSar: number;
  setupFeeWaived: boolean;
  status: SubscriptionStatus;
  /** ISO timestamp from the engine; null when the stay is not on a trial. */
  trialEndsAt: string | null;
  /** ISO timestamp from the engine; null when no price lock is recorded. */
  priceLockedUntil: string | null;
  /** YYYY-MM-DD */
  startedAt?: string;
  /** YYYY-MM-DD */
  currentPeriodEndsAt?: string;
  /** YYYY-MM-DD */
  nextRenewalAt?: string;
}

/** Which write actions the current data source can actually persist. */
export interface RepositoryCapabilities {
  editApartments: boolean;
  editCoordinators: boolean;
  editSettings: boolean;
  updateBookingStatus: boolean;
  manageWhatsApp: boolean;
}

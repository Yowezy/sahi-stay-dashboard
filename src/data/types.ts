/** Shared domain types for the SAHI STAY dashboard. */

export type DayKey = 'sat' | 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri';

export type BookingStatus = 'awaiting-payment' | 'confirmed' | 'cancelled' | 'expired';
export type PaymentStatus = 'unpaid' | 'claimed' | 'paid';
export type ConfirmationDelivery = 'sent' | 'pending' | 'failed' | 'not_sent';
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
  /** Explicit optional coordinates; null or invalid pairs never produce a pin. */
  latitude: number | null;
  longitude: number | null;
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
  | 'latitude'
  | 'longitude'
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
  paymentStatus: PaymentStatus;
  /** Temporary hold expiry for awaiting-payment bookings. */
  holdExpiresAt: string | null;
  /** Latest confirmation/cancellation delivery state reported by the engine. */
  confirmationDelivery: ConfirmationDelivery | null;
  /** Owner-uploaded transfer receipt; mock placeholder URL in the demo. */
  paymentProofUrl: string | null;
  /** When payment was first claimed (proof or text); null = unknown/never. */
  paymentClaimedAt: string | null;
  /** Expiry of the signed proof URL; owner-only, null when unavailable. */
  paymentProofExpiresAt: string | null;
  /** Detail-only proof metadata; owner-only, null in list responses. */
  paymentProofKind: 'image' | 'document' | null;
  paymentProofMimeType: string | null;
  paymentProofReceivedAt: string | null;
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
  | 'disconnected'
  | 'unknown';

export type WhatsAppQrStatus = 'connected' | 'waiting' | 'disconnected' | 'unknown';

export interface StaySettings {
  stayId: string;
  stayName: string;
  city: string;
  description: string;
  /** Read-only owner phone fallback from onboarding. */
  ownerPhone: string;
  /** Effective owner alert recipient (configured alert phone or owner-phone fallback). */
  ownerAlertNumber: string;
  /** Configured alert phone as an editable draft; empty when unset. */
  alertPhone: string;
  /** Whether a dedicated alertPhone is configured instead of the fallback. */
  alertPhoneConfigured: boolean;
  /** Guest-facing support number. */
  supportPhone: string;
  /** HH:mm in 24-hour format, Asia/Riyadh local time. */
  checkInTime: string;
  /** HH:mm in 24-hour format, Asia/Riyadh local time. */
  checkOutTime: string;
  paymentInstructions: string;
  bankName: string;
  accountName: string;
  iban: string;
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
  | 'supportPhone'
  | 'checkInTime'
  | 'checkOutTime'
  | 'paymentInstructions'
  | 'bankName'
  | 'accountName'
  | 'iban'
  | 'alertPhone'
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
  /** QR/link state from the engine; unknown is preserved, never downgraded to disconnected. */
  qrStatus: WhatsAppQrStatus;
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
  monthlyPriceSar: number | null;
  lockedMonths: number | null;
  upfrontMonths: number | null;
  upfrontTotalSar: number | null;
  setupFeeWaived: boolean | null;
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
  manageWhatsAppLinking: boolean;
  /** Owner-only organization member management via the identity API. */
  manageMembers: boolean;
}

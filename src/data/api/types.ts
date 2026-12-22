/** Exact JSON shapes returned by the SAHI STAY engine API. */

export type ApiRole = 'platform_admin' | 'owner' | 'reception';

export interface ApiBotMessage {
  key: string;
  label: string;
  defaultTemplate: string;
  template: string;
  isModified: boolean;
  variables: string[];
  requiredVariables: string[];
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface ApiLoginResponse {
  token: string;
  role: ApiRole;
  stayId: string | null;
}

export interface ApiApartment {
  id: string;
  stayId: string;
  name: string;
  city: string;
  district: string;
  locationUrl: string;
  pricePerNightSar: number;
  maxGuests: number;
  bedrooms: number;
  bathrooms: number;
  notes: string;
  blockedDates: string[];
  /** Entry details are optional for older engine builds; map missing to "". */
  unitNumber?: string;
  buildingOrFloor?: string;
  entryMethod?: string;
  accessCode?: string;
  parkingInstructions?: string;
  wifiNetworkName?: string;
  wifiPassword?: string;
  additionalEntryInstructions?: string;
  createdAt: string;
}

export interface ApiApartmentWriteBody {
  name: string;
  city: string;
  district: string;
  locationUrl: string;
  pricePerNightSar: number;
  maxGuests: number;
  bedrooms: number;
  bathrooms: number;
  notes: string;
  blockedDates: string[];
  unitNumber: string;
  buildingOrFloor: string;
  entryMethod: string;
  accessCode: string;
  parkingInstructions: string;
  wifiNetworkName: string;
  wifiPassword: string;
  additionalEntryInstructions: string;
}

export type ApiBookingStatus = 'awaiting_payment' | 'confirmed' | 'cancelled';
export type ApiBookingSource = 'whatsapp' | 'manual';

export interface ApiBooking {
  id: string;
  stayId: string;
  reference: string;
  guestName: string;
  guestPhone: string;
  apartmentId: string;
  apartmentName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  totalSar: number;
  status: ApiBookingStatus;
  paymentProofUrl: string | null;
  source: ApiBookingSource;
  coordinatorId: string | null;
  coordinatorName: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApiCreateBookingBody {
  guestName: string;
  guestPhone: string;
  apartmentId: string;
  checkIn: string;
  checkOut: string;
  coordinatorId: string | null;
  notes: string;
}

export interface ApiCoordinator {
  id: string;
  stayId: string;
  name: string;
  phone: string;
  role: string;
  apartmentIds: string[];
  notes: string;
  createdAt: string;
}

export interface ApiCoordinatorWriteBody {
  name: string;
  phone: string;
  role: string;
  apartmentIds: string[];
  notes: string;
}

export type ApiWhatsAppStatus = 'connected' | 'connecting' | 'pending' | 'disconnected';

export interface ApiStay {
  id: string;
  name: string;
  city: string;
  description: string;
  location: string;
  mapsUrl: string;
  ownerPhone: string;
  supportPhone: string;
  checkInTime: string;
  checkOutTime: string;
  paymentInstructions: string;
  whatsappStatus: ApiWhatsAppStatus;
  whatsappNumber: string;
  /** Optional for older engine builds; treated as off when missing. */
  staffHandoffEnabled?: boolean;
}

export interface ApiStayUpdateBody {
  name: string;
  city: string;
  description: string;
  location: string;
  mapsUrl: string;
  supportPhone: string;
  checkInTime: string;
  checkOutTime: string;
  paymentInstructions: string;
  staffHandoffEnabled: boolean;
}

export interface ApiWhatsAppConnection {
  status: ApiWhatsAppStatus;
  phoneNumber: string;
  connectedAt: string | null;
  pairingCode: string | null;
  qrPayload: string | null;
}

export type ApiSubscriptionStatus = 'trial' | 'active' | 'past_due' | 'cancelled';

export interface ApiSubscription {
  stayId: string;
  status: ApiSubscriptionStatus;
  planSar: number;
  trialEndsAt: string | null;
  priceLockedUntil: string | null;
  upfrontSar: number;
}

export interface ApiErrorBody {
  error: string;
}

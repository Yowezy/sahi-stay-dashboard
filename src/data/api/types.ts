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
  latitude?: number | null;
  longitude?: number | null;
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
  latitude: number | null;
  longitude: number | null;
  unitNumber: string;
  buildingOrFloor: string;
  entryMethod: string;
  accessCode: string;
  parkingInstructions: string;
  wifiNetworkName: string;
  wifiPassword: string;
  additionalEntryInstructions: string;
}

export type ApiBookingStatus = 'awaiting-payment' | 'confirmed' | 'cancelled' | 'expired';
export type ApiPaymentStatus = 'unpaid' | 'claimed' | 'paid';
export type ApiConfirmationDelivery = 'sent' | 'pending' | 'failed' | 'not_sent';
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
  paymentStatus: ApiPaymentStatus;
  holdExpiresAt: string | null;
  confirmationDelivery: ApiConfirmationDelivery | null;
  paymentProofUrl: string;
  paymentClaimedAt?: string | null;
  paymentProofExpiresAt?: string | null;
  paymentProofKind?: 'image' | 'document' | null;
  paymentProofMimeType?: string | null;
  paymentProofReceivedAt?: string | null;
  proofRejectionDelivery?: 'sent' | 'pending' | 'failed';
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
  status?: 'awaiting-payment' | 'confirmed';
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

export type ApiWhatsAppStatus = 'connected' | 'connecting' | 'pending' | 'disconnected' | 'unknown';
/** Canonical QR status plus legacy engine values accepted during transition. */
export type ApiQrStatus =
  | 'connected'
  | 'waiting'
  | 'disconnected'
  | 'unknown'
  | 'available'
  | 'none';

export interface ApiStay {
  id: string;
  name: string;
  city: string;
  description: string;
  ownerPhone: string;
  ownerAlertNumber: string;
  alertPhoneConfigured: boolean;
  supportPhone: string;
  checkInTime: string;
  checkOutTime: string;
  paymentInstructions: string;
  bankName: string;
  accountName: string;
  iban: string;
  whatsappStatus: ApiWhatsAppStatus;
  whatsappNumber: string;
  /** Optional for older engine builds; treated as off when missing. */
  staffHandoffEnabled?: boolean;
}

export interface ApiStayUpdateBody {
  name: string;
  city: string;
  description: string;
  supportPhone: string;
  ownerAlertNumber: string;
  checkInTime: string;
  checkOutTime: string;
  paymentInstructions: string;
  bankName: string;
  accountName: string;
  iban: string;
  staffHandoffEnabled: boolean;
}

export interface ApiWhatsAppConnection {
  status: ApiWhatsAppStatus;
  phoneNumber: string;
  connectedAt: string | null;
  pairingCode: string | null;
  qrPayload: string | null;
  qrStatus?: ApiQrStatus | string | null;
}

export type ApiSubscriptionStatus = 'trial' | 'active' | 'past_due' | 'cancelled';

export interface ApiSubscription {
  stayId: string;
  status: ApiSubscriptionStatus;
  planSar: number | null;
  trialEndsAt: string | null;
  priceLockedUntil: string | null;
  upfrontSar: number | null;
}

export interface ApiErrorBody {
  error: string;
}

export type ApiMembershipRole = 'owner' | 'reception';

export interface ApiAuthUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  platformAdmin?: boolean;
}

export interface ApiAuthSession {
  id: string;
  token?: string;
  userId: string;
  expiresAt: string;
  activeOrganizationId?: string | null;
}

export interface ApiAuthSessionResponse {
  session: ApiAuthSession;
  user: ApiAuthUser;
}

export interface ApiOrganization {
  id: string;
  name: string;
  slug: string;
  createdAt?: string;
  /** Core contract: JSON string or object carrying { sector: 'stay' | 'clinic' }. */
  metadata?: unknown;
  sector?: 'stay' | 'clinic';
}

export interface ApiSignInSocialResponse {
  url: string;
  redirect?: boolean;
}

export interface ApiSignInEmailOtpResponse {
  token: string;
  user: ApiAuthUser;
}

export interface ApiCompanySignupResponse {
  role: ApiMembershipRole;
  organizationId: string;
  organization: Pick<ApiOrganization, 'id' | 'name' | 'slug'>;
  clinicId: string | null;
  sector: 'stay' | 'clinic';
  user: ApiAuthUser;
}

export interface ApiMember {
  id: string;
  userId: string;
  email: string;
  name: string;
  role: string;
  createdAt: string | null;
}

export interface ApiInvitation {
  id: string;
  email: string;
  role: string;
  organizationId: string;
  inviterId: string;
  status: string;
  expiresAt: string;
  organizationName: string;
  organizationSlug: string;
  inviterEmail: string;
}

export interface ApiSessionActionResult {
  status: boolean;
}

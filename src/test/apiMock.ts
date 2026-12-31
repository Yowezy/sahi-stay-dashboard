import { vi } from 'vitest';
import { createDefaultBotMessages } from '../data/botMessages';
import { writeSession } from '../data/api/session';
import type {
  ApiApartment,
  ApiBooking,
  ApiBotMessage,
  ApiCoordinator,
  ApiStay,
  ApiSubscription,
  ApiWhatsAppConnection,
} from '../data/api/types';

export interface MockRequest {
  method: string;
  path: string;
  body: unknown;
  headers: Record<string, string>;
}

export interface MockReply {
  status?: number;
  body?: unknown;
}

export interface ApiMockHandle {
  requests: MockRequest[];
  fetchMock: ReturnType<typeof vi.fn>;
}

/** Stubs global fetch with a small JSON router and records every request. */
export function installApiMock(
  handler: (request: MockRequest) => MockReply | undefined,
): ApiMockHandle {
  const requests: MockRequest[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === 'string' ? new URL(input) : input instanceof URL ? input : new URL(input.url);
    const method = (init?.method ?? 'GET').toUpperCase();
    const headers: Record<string, string> = {};
    const rawHeaders = init?.headers;
    if (rawHeaders && !(rawHeaders instanceof Headers) && !Array.isArray(rawHeaders)) {
      for (const [key, value] of Object.entries(rawHeaders)) headers[key] = String(value);
    }
    let body: unknown;
    if (typeof init?.body === 'string') {
      try {
        body = JSON.parse(init.body) as unknown;
      } catch {
        body = init.body;
      }
    }
    const request: MockRequest = { method, path: `${url.pathname}${url.search}`, body, headers };
    requests.push(request);
    const reply = handler(request);
    if (!reply) {
      return new Response(JSON.stringify({ error: 'not_found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify(reply.body ?? {}), {
      status: reply.status ?? 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  return { requests, fetchMock };
}

export const API_STAY: ApiStay = {
  id: 'stay-1',
  name: 'صاحي للشقق',
  city: 'الرياض',
  description: 'شقق مفروشة بضيافة سعودية في أحياء الرياض.',
  ownerPhone: '+966 55 123 4567',
  ownerAlertNumber: '+966 55 123 4567',
  alertPhoneConfigured: true,
  supportPhone: '0551234567',
  checkInTime: '15:00',
  checkOutTime: '12:00',
  paymentInstructions: 'حوّل الإجمالي على حساب صاحي للشقق وأرسل صورة الإيصال.',
  bankName: 'بنك تجريبي',
  accountName: 'صاحي للشقق',
  iban: 'SA0000000000000000000000',
  whatsappStatus: 'connected',
  whatsappNumber: '+1 (555) 650-6238',
  staffHandoffEnabled: false,
};

export const API_APARTMENTS: ApiApartment[] = [
  {
    id: 'apt-yasmin',
    stayId: 'stay-1',
    name: 'شقة الياسمين',
    city: 'الرياض',
    district: 'حي الياسمين',
    locationUrl: 'https://maps.google.com/?q=yasmin',
    photoUrl: null,
    pricePerNightSar: 420,
    maxGuests: 4,
    bedrooms: 2,
    bathrooms: 2,
    blockedDates: [],
    createdAt: '2026-11-01T08:00:00.000Z',
  },
  {
    id: 'apt-narjis',
    stayId: 'stay-1',
    name: 'استوديو النرجس',
    city: 'الرياض',
    district: 'حي النرجس',
    locationUrl: 'https://maps.google.com/?q=narjis',
    photoUrl: null,
    pricePerNightSar: 260,
    maxGuests: 2,
    bedrooms: 1,
    bathrooms: 1,
    blockedDates: ['2026-12-23', '2026-12-24'],
    createdAt: '2026-11-01T08:00:00.000Z',
  },
];

export const API_COORDINATORS: ApiCoordinator[] = [
  {
    id: 'coord-sara',
    stayId: 'stay-1',
    name: 'سارة الحربي',
    phone: '0551112233',
    role: 'منسقة الحجوزات',
    apartmentIds: ['apt-yasmin'],
    notes: '',
    createdAt: '2026-11-01T08:00:00.000Z',
  },
];

export const API_BOOKINGS: ApiBooking[] = [
  {
    id: 'booking-1',
    stayId: 'stay-1',
    reference: 'SS-AB12CD',
    guestName: 'خالد الشمري',
    guestPhone: '0551001001',
    apartmentId: 'apt-yasmin',
    apartmentName: 'شقة الياسمين',
    checkIn: '2026-12-19',
    checkOut: '2026-12-21',
    nights: 2,
    totalSar: 840,
    status: 'awaiting-payment',
    paymentStatus: 'claimed',
    holdExpiresAt: '2026-12-19T12:00:00.000Z',
    confirmationDelivery: null,
    paymentProofUrl: '/proofs/mock-transfer.svg',
    source: 'whatsapp',
    coordinatorId: 'coord-sara',
    coordinatorName: 'سارة الحربي',
    notes: 'وصول مسائي.',
    createdAt: '2026-12-18T08:00:00.000Z',
    updatedAt: '2026-12-18T08:00:00.000Z',
  },
  {
    id: 'booking-2',
    stayId: 'stay-1',
    reference: 'SS-EF34GH',
    guestName: 'منى العبدالله',
    guestPhone: '0552002002',
    apartmentId: 'apt-narjis',
    apartmentName: 'استوديو النرجس',
    checkIn: '2026-12-17',
    checkOut: '2026-12-19',
    nights: 2,
    totalSar: 520,
    status: 'confirmed',
    paymentStatus: 'paid',
    holdExpiresAt: null,
    confirmationDelivery: 'sent',
    paymentProofUrl: "",
    source: 'manual',
    coordinatorId: 'coord-sara',
    coordinatorName: 'سارة الحربي',
    notes: '',
    createdAt: '2026-12-16T08:00:00.000Z',
    updatedAt: '2026-12-16T08:00:00.000Z',
  },
  {
    id: 'booking-3',
    stayId: 'stay-1',
    reference: 'SS-IJ56KL',
    guestName: 'لطيفة الغامدي',
    guestPhone: '0558008008',
    apartmentId: 'apt-yasmin',
    apartmentName: 'شقة الياسمين',
    checkIn: '2026-12-27',
    checkOut: '2026-12-29',
    nights: 2,
    totalSar: 840,
    status: 'cancelled',
    paymentStatus: 'unpaid',
    holdExpiresAt: null,
    confirmationDelivery: null,
    paymentProofUrl: "",
    source: 'whatsapp',
    coordinatorId: null,
    coordinatorName: '',
    notes: '',
    createdAt: '2026-12-15T08:00:00.000Z',
    updatedAt: '2026-12-16T08:00:00.000Z',
  },
];

export const API_WHATSAPP: ApiWhatsAppConnection = {
  status: 'connected',
  phoneNumber: '+1 (555) 650-6238',
  connectedAt: '2026-12-10T08:00:00.000Z',
  pairingCode: null,
  qrPayload: null,
  qrStatus: 'none',
};

export const API_BOT_MESSAGES: ApiBotMessage[] = createDefaultBotMessages();

/** Default mock onboarding is complete so dashboard-boot tests pass the S88 gate. */
export const API_ONBOARDING = {
  completed: true,
  completedAt: '2026-12-01T08:00:00.000Z',
  skipped: false,
  skippedAt: null as string | null,
  canActivate: true,
  steps: {
    apartment: { done: true, apartmentCount: 2 },
    payment: { done: true, missing: [] as string[] },
    whatsapp: { done: true, status: 'connected' },
  },
};

export const API_SUBSCRIPTION: ApiSubscription = {
  stayId: 'stay-1',
  status: 'active',
  planSar: null,
  trialEndsAt: null,
  priceLockedUntil: '2027-12-19T20:59:59.000Z',
  upfrontSar: null,
};

export function defaultApiHandler(options: {
  bookings?: ApiBooking[];
  apartments?: ApiApartment[];
  coordinators?: ApiCoordinator[];
  stay?: ApiStay;
  whatsapp?: ApiWhatsAppConnection;
  subscription?: ApiSubscription;
  onboarding?: typeof API_ONBOARDING;
} = {}) {
  const bookings = options.bookings ?? API_BOOKINGS;
  const apartments = options.apartments ?? API_APARTMENTS;
  const coordinators = options.coordinators ?? API_COORDINATORS;
  const stay = options.stay ?? API_STAY;
  const whatsapp = options.whatsapp ?? API_WHATSAPP;
  const subscription = options.subscription ?? API_SUBSCRIPTION;
  const onboarding = options.onboarding ?? API_ONBOARDING;
  return (request: MockRequest): MockReply | undefined => {
    const { method, path } = request;
    if (method === 'GET' && path === '/api/stay') return { body: stay };
    if (method === 'GET' && path === '/api/apartments') return { body: apartments };
    if (method === 'GET' && path === '/api/coordinators') return { body: coordinators };
    if (method === 'GET' && path === '/api/subscription') return { body: subscription };
    if (method === 'GET' && path === '/api/onboarding') return { body: onboarding };
    if (method === 'POST' && path === '/api/onboarding/activate') {
      return { body: { ...onboarding, completed: true } };
    }
    if (method === 'POST' && path === '/api/onboarding/skip') {
      return {
        body: { ...onboarding, skipped: true, skippedAt: '2026-12-31T09:00:00.000Z' },
      };
    }
    if (method === 'GET' && path === '/api/whatsapp-link/status') return { body: whatsapp };
    if (method === 'POST' && path === '/api/whatsapp-link/qr') {
      return {
        body: {
          status: 'pending',
          phoneNumber: whatsapp.phoneNumber,
          connectedAt: null,
          pairingCode: null,
          qrPayload: 'https://web.whatsapp.com/#engine-test-qr',
          qrStatus: 'available',
        },
      };
    }
    if (method === 'POST' && path === '/api/whatsapp-link/pairing-code') {
      const body = request.body as { phoneNumber?: string } | undefined;
      return {
        body: {
          status: 'pending',
          phoneNumber: body?.phoneNumber ?? whatsapp.phoneNumber,
          connectedAt: null,
          pairingCode: 'ABCD2345',
          qrPayload: null,
        },
      };
    }
    if (method === 'GET' && path === '/api/bot-messages') {
      return { body: API_BOT_MESSAGES };
    }
    if (method === 'GET' && path.startsWith('/api/bookings')) return { body: bookings };
    return undefined;
  };
}

export function seedApiSession(role: 'owner' | 'reception' | 'platform_admin' = 'owner'): void {
  writeSession({ token: 'test-token', role, stayId: role === 'platform_admin' ? null : 'stay-1' });
}

export function clearApiSession(): void {
  window.sessionStorage.clear();
  window.localStorage.clear();
}

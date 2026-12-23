import { describe, expect, it } from 'vitest';
import {
  toApiCreateBookingBody,
  mapApiApartment,
  mapApiBooking,
  mapApiStay,
  mapApiSubscription,
  mapApiWhatsAppConnection,
  toApiApartmentBody,
  toApiStayBody,
} from './mappers';
import type {
  ApiApartment,
  ApiBooking,
  ApiStay,
  ApiSubscription,
  ApiWhatsAppConnection,
} from './types';

const stayDto: ApiStay = {
  id: 'stay-1',
  name: 'صاحي للشقق',
  city: 'الرياض',
  description: '',
  ownerPhone: '+966 50 000 0000',
  ownerAlertNumber: '0500000001',
  alertPhoneConfigured: true,
  supportPhone: '',
  checkInTime: '15:00',
  checkOutTime: '12:00',
  paymentInstructions: 'حوّل المبلغ ثم أرسل الإيصال.',
  bankName: 'بنك تجريبي',
  accountName: 'صاحي للشقق',
  iban: 'SA0000000000000000000000',
  whatsappStatus: 'connected',
  whatsappNumber: '+966 50 000 0002',
  staffHandoffEnabled: false,
};

const bookingDto: ApiBooking = {
  id: 'booking-1',
  stayId: 'stay-1',
  reference: 'SS-ABC123',
  guestName: 'ضيف اختبار',
  guestPhone: '0500000003',
  apartmentId: 'apt-1',
  apartmentName: 'شقة اختبار',
  checkIn: '2026-12-20',
  checkOut: '2026-12-22',
  nights: 2,
  totalSar: 600,
  status: 'awaiting-payment',
  paymentStatus: 'unpaid',
  holdExpiresAt: '2026-12-19T12:00:00.000Z',
  confirmationDelivery: null,
  paymentProofUrl: null,
  source: 'whatsapp',
  coordinatorId: null,
  coordinatorName: '',
  notes: '',
  createdAt: '2026-12-19T08:00:00.000Z',
  updatedAt: '2026-12-19T08:00:00.000Z',
};

const apartmentDto: ApiApartment = {
  id: 'apt-1',
  stayId: 'stay-1',
  name: 'شقة اختبار',
  city: 'الرياض',
  district: 'حي الاختبار',
  locationUrl: 'https://maps.google.com/?q=apt',
  pricePerNightSar: 300,
  maxGuests: 4,
  bedrooms: 2,
  bathrooms: 2,
  notes: '',
  blockedDates: [],
  latitude: 12.3456,
  longitude: 45.6789,
  unitNumber: 'TEST-ONLY-UNIT',
  buildingOrFloor: 'TEST-ONLY-FLOOR',
  entryMethod: 'TEST-ONLY-METHOD',
  accessCode: 'TEST-ONLY-CODE',
  parkingInstructions: 'TEST-ONLY-PARKING',
  wifiNetworkName: 'TEST-ONLY-WIFI',
  wifiPassword: 'TEST-ONLY-PASS',
  additionalEntryInstructions: 'TEST-ONLY-EXTRA',
  createdAt: '2026-12-01T08:00:00.000Z',
};

const whatsappDto: ApiWhatsAppConnection = {
  status: 'unknown',
  phoneNumber: '',
  connectedAt: null,
  pairingCode: null,
  qrPayload: null,
  qrStatus: 'unknown',
};

describe('frozen engine/dashboard contract fields', () => {
  it('maps stay alert, payment, and structured transfer fields', () => {
    const configured = mapApiStay(stayDto);
    expect(configured).not.toHaveProperty('location');
    expect(configured).not.toHaveProperty('mapsUrl');
    expect(configured).toMatchObject({
      ownerPhone: '+966 50 000 0000',
      ownerAlertNumber: '0500000001',
      alertPhone: '0500000001',
      alertPhoneConfigured: true,
      bankName: 'بنك تجريبي',
      accountName: 'صاحي للشقق',
      iban: 'SA0000000000000000000000',
    });
    const stayBody = toApiStayBody(configured);
    expect(stayBody.ownerAlertNumber).toBe('0500000001');
    expect(stayBody).not.toHaveProperty('location');
    expect(stayBody).not.toHaveProperty('mapsUrl');

    const fallback = mapApiStay({
      ...stayDto,
      ownerAlertNumber: '',
      ownerPhone: '+966 50 000 0000',
      alertPhoneConfigured: false,
    });
    expect(fallback).toMatchObject({
      ownerPhone: '+966 50 000 0000',
      ownerAlertNumber: '+966 50 000 0000',
      alertPhone: '',
      alertPhoneConfigured: false,
    });
    expect(toApiStayBody(fallback).ownerAlertNumber).toBe('');

    // The frozen alertPhoneConfigured flag is authoritative over inferred comparisons.
    expect(
      mapApiStay({
        ...stayDto,
        alertPhoneConfigured: false,
        ownerAlertNumber: '0500000001',
        ownerPhone: '+966 50 000 0000',
      }),
    ).toMatchObject({
      ownerAlertNumber: '0500000001',
      alertPhone: '',
      alertPhoneConfigured: false,
    });
    // A configured draft never falls back to ownerPhone when the configured value is empty.
    const configuredEmpty = mapApiStay({
      ...stayDto,
      alertPhoneConfigured: true,
      ownerAlertNumber: '',
      ownerPhone: '+966 50 000 0000',
    });
    expect(configuredEmpty).toMatchObject({
      ownerAlertNumber: '+966 50 000 0000',
      alertPhone: '',
      alertPhoneConfigured: true,
    });
    expect(toApiStayBody(configuredEmpty).ownerAlertNumber).toBe('');

    // Older engines without the flag still distinguish configured vs fallback.
    expect(
      mapApiStay({
        ...stayDto,
        alertPhoneConfigured: undefined as unknown as boolean,
        ownerAlertNumber: '0500000001',
        ownerPhone: '+966 50 000 0000',
      }),
    ).toMatchObject({
      alertPhone: '0500000001',
      alertPhoneConfigured: true,
    });
    expect(
      mapApiStay({
        ...stayDto,
        alertPhoneConfigured: undefined as unknown as boolean,
        ownerAlertNumber: '+966 50 000 0000',
        ownerPhone: '+966 50 000 0000',
      }),
    ).toMatchObject({ alertPhone: '', alertPhoneConfigured: false });
  });

  it('maps booking status, paymentState, hold expiry, and confirmation delivery', () => {
    const awaiting = mapApiBooking(bookingDto);
    expect(awaiting).toMatchObject({
      status: 'awaiting-payment',
      paymentStatus: 'unpaid',
      holdExpiresAt: '2026-12-19T12:00:00.000Z',
      confirmationDelivery: null,
    });
    expect(
      mapApiBooking({
        ...bookingDto,
        status: 'expired',
        paymentStatus: 'unpaid',
        holdExpiresAt: null,
      }),
    ).toMatchObject({ status: 'expired', paymentStatus: 'unpaid', holdExpiresAt: null });
    expect(
      mapApiBooking({
        ...bookingDto,
        status: 'confirmed',
        paymentStatus: 'paid',
        holdExpiresAt: null,
        confirmationDelivery: 'sent',
      }),
    ).toMatchObject({
      status: 'confirmed',
      paymentStatus: 'paid',
      holdExpiresAt: null,
      confirmationDelivery: 'sent',
    });
    expect(
      mapApiBooking({
        ...bookingDto,
        status: 'cancelled',
        paymentStatus: 'unpaid',
        holdExpiresAt: null,
        confirmationDelivery: 'pending',
      }),
    ).toMatchObject({
      status: 'cancelled',
      confirmationDelivery: 'pending',
    });
  });

  it('accepts only complete in-range coordinates and never invents a pin', () => {
    expect(mapApiApartment(apartmentDto)).toMatchObject({
      latitude: 12.3456,
      longitude: 45.6789,
    });
    for (const [latitude, longitude] of [
      [null, null],
      [12.3456, null],
      [null, 45.6789],
      [91, 45.6789],
      [12.3456, 181],
      [Number.NaN, 45.6789],
    ] as Array<[number | null, number | null]>) {
      expect(mapApiApartment({ ...apartmentDto, latitude, longitude })).toMatchObject({
        latitude: null,
        longitude: null,
      });
    }
    const writeBody = toApiApartmentBody({
      ...mapApiApartment(apartmentDto),
      name: apartmentDto.name,
      city: apartmentDto.city,
      district: apartmentDto.district,
      locationUrl: apartmentDto.locationUrl,
      pricePerNightSar: apartmentDto.pricePerNightSar,
      maxGuests: apartmentDto.maxGuests,
      bedrooms: apartmentDto.bedrooms,
      bathrooms: apartmentDto.bathrooms,
      notes: apartmentDto.notes,
      blockedDates: apartmentDto.blockedDates,
    });
    expect(writeBody).toMatchObject({ latitude: 12.3456, longitude: 45.6789 });
  });

  it('maps canonical QR states and real engine legacy values during transition', () => {
    for (const qrStatus of ['connected', 'waiting', 'disconnected', 'unknown'] as const) {
      expect(mapApiWhatsAppConnection({ ...whatsappDto, qrStatus })).toMatchObject({ qrStatus });
    }
    expect(
      mapApiWhatsAppConnection({
        ...whatsappDto,
        status: 'pending',
        phoneNumber: '+966 50 000 0002',
        qrStatus: 'available',
        qrPayload: 'https://web.whatsapp.com/#engine-test-qr',
      }),
    ).toMatchObject({
      status: 'pending',
      qrStatus: 'waiting',
      qrPayload: 'https://web.whatsapp.com/#engine-test-qr',
    });
    expect(
      mapApiWhatsAppConnection({
        ...whatsappDto,
        status: 'connected',
        qrStatus: 'none',
      }),
    ).toMatchObject({ status: 'connected', qrStatus: 'disconnected' });
    expect(
      mapApiWhatsAppConnection({
        ...whatsappDto,
        status: 'disconnected',
        qrStatus: 'none',
      }),
    ).toMatchObject({ status: 'disconnected', qrStatus: 'disconnected' });
    expect(
      mapApiWhatsAppConnection({
        ...whatsappDto,
        status: 'disconnected',
        qrStatus: 'unknown',
      }),
    ).toMatchObject({ status: 'disconnected', qrStatus: 'unknown' });
    expect(
      mapApiWhatsAppConnection({
        ...whatsappDto,
        status: 'pending',
        qrStatus: 'mystery' as unknown as string,
      }),
    ).toMatchObject({ status: 'pending', qrStatus: 'unknown' });
    expect(
      mapApiWhatsAppConnection({
        ...whatsappDto,
        status: 'mystery' as unknown as ApiWhatsAppConnection['status'],
        qrStatus: undefined,
      }),
    ).toMatchObject({ status: 'unknown', qrStatus: 'unknown' });
  });

  it('sends explicit manual confirmed status and omits status for the awaiting-payment default', () => {
    const base = {
      guestName: ' ضيف اختبار ',
      guestPhone: ' 0500000003 ',
      apartmentId: 'apt-1',
      checkIn: '2026-12-20',
      checkOut: '2026-12-22',
      source: 'manual' as const,
    };
    expect(toApiCreateBookingBody({ ...base, status: 'confirmed' })).toMatchObject({
      status: 'confirmed',
      guestName: 'ضيف اختبار',
    });
    expect(toApiCreateBookingBody({ ...base, status: 'awaiting-payment' })).not.toHaveProperty(
      'status',
    );
    expect(toApiCreateBookingBody(base)).not.toHaveProperty('status');
  });

  it('does not invent Stay subscription pricing when the engine leaves it undecided', () => {
    const undecided: ApiSubscription = {
      stayId: 'stay-1',
      status: 'active',
      planSar: null,
      trialEndsAt: null,
      priceLockedUntil: null,
      upfrontSar: null,
    };
    expect(mapApiSubscription(undecided)).toMatchObject({
      monthlyPriceSar: null,
      lockedMonths: null,
      upfrontMonths: null,
      upfrontTotalSar: null,
      setupFeeWaived: null,
    });
    expect(
      mapApiSubscription({ ...undecided, planSar: 321, upfrontSar: 654 }),
    ).toMatchObject({ monthlyPriceSar: 321, upfrontTotalSar: 654, lockedMonths: null });
  });
});

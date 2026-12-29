import { describe, expect, it } from 'vitest';
import { MemoryStorage } from '../../test/memoryStorage';
import {
  API_APARTMENTS,
  API_BOOKINGS,
  API_COORDINATORS,
  API_BOT_MESSAGES,
  API_STAY,
  API_SUBSCRIPTION,
  API_WHATSAPP,
  defaultApiHandler,
  installApiMock,
  type MockRequest,
  type MockReply,
} from '../../test/apiMock';
import { FeatureUnavailableError } from '../errors';
import { ApiClient } from './ApiClient';
import { ApiError, toArabicErrorMessage } from './errors';
import {
  blockedDatesFromRange,
  mapApiApartment,
  mapApiBooking,
  mapApiCoordinator,
  mapApiStay,
  mapApiSubscription,
  mapApiWhatsAppConnection,
  toApiApartmentBody,
  toApiCreateBookingBody,
  toApiStayBody,
} from './mappers';
import { createApiRepositories } from './createApiRepositories';
import { clearSession, readSession, writeSession } from './session';

function apiClient(role?: 'owner' | 'reception' | 'platform_admin') {
  let token: string | null = role ? 'test-token' : null;
  const client = new ApiClient({
    baseUrl: 'https://engine.example',
    getToken: () => token,
  });
  return {
    client,
    repositories: createApiRepositories(client, { role }),
    clearToken: () => {
      token = null;
    },
  };
}

describe('API mappers', () => {
  it('maps stay DTOs to domain objects', () => {
    expect(mapApiStay(API_STAY)).toMatchObject({
      stayId: 'stay-1',
      stayName: 'صاحي للشقق',
      ownerPhone: '+966 55 123 4567',
      ownerAlertNumber: '+966 55 123 4567',
      alertPhone: '+966 55 123 4567',
      alertPhoneConfigured: true,
      supportPhone: '0551234567',
      bankName: 'بنك تجريبي',
      accountName: 'صاحي للشقق',
      iban: 'SA0000000000000000000000',
      whatsappStatus: 'connected',
      staffHandoffEnabled: false,
    });
    expect(
      mapApiStay({
        ...API_STAY,
        ownerAlertNumber: '',
        ownerPhone: '+966 55 000 0000',
        alertPhoneConfigured: false,
      }),
    ).toMatchObject({
      ownerAlertNumber: '+966 55 000 0000',
      alertPhone: '',
      alertPhoneConfigured: false,
    });
    expect(
      mapApiStay({ ...API_STAY, staffHandoffEnabled: undefined }),
    ).toMatchObject({ staffHandoffEnabled: false });
    expect(mapApiStay({ ...API_STAY, staffHandoffEnabled: true })).toMatchObject({
      staffHandoffEnabled: true,
    });
    expect(mapApiApartment(API_APARTMENTS[0]!)).toMatchObject({
      id: 'apt-yasmin',
      pricePerNightSar: 420,
      blockedDates: [],
      unitNumber: '',
      buildingOrFloor: '',
      accessCode: '',
        wifiNetworkName: '',
      wifiPassword: '',
      additionalEntryInstructions: '',
    });
    expect(mapApiCoordinator(API_COORDINATORS[0]!)).toMatchObject({
      id: 'coord-sara',
      apartmentIds: ['apt-yasmin'],
    });
    expect(mapApiBooking(API_BOOKINGS[0]!)).toMatchObject({
      status: 'awaiting-payment',
      paymentStatus: 'claimed',
      holdExpiresAt: '2026-12-19T12:00:00.000Z',
      confirmationDelivery: null,
      source: 'whatsapp',
      apartmentName: 'شقة الياسمين',
      coordinatorName: 'سارة الحربي',
    });
    expect(
      mapApiBooking({ ...API_BOOKINGS[1]!, status: 'expired', paymentStatus: 'unpaid' }),
    ).toMatchObject({
      status: 'expired',
      paymentStatus: 'unpaid',
    });
    expect(mapApiBooking({ ...API_BOOKINGS[0]!, status: 'confirmed', source: 'manual' })).toMatchObject({
      status: 'confirmed',
      source: 'manual',
    });
    expect(mapApiBooking({ ...API_BOOKINGS[0]!, status: 'cancelled' }).status).toBe('cancelled');
    expect(mapApiWhatsAppConnection(API_WHATSAPP)).toEqual({
      status: 'connected',
      phoneNumber: '+1 (555) 650-6238',
      connectedAt: '2026-12-10T08:00:00.000Z',
      pairingCode: null,
      qrPayload: null,
      qrStatus: 'disconnected',
      linkError: null,
    });
    expect(
      mapApiWhatsAppConnection({
        ...API_WHATSAPP,
        status: 'disconnected',
        error: 'phone_mismatch',
      }),
    ).toMatchObject({ status: 'disconnected', linkError: 'phone_mismatch' });
    expect(mapApiWhatsAppConnection({ ...API_WHATSAPP, status: 'pending', qrStatus: undefined, pairingCode: 'ABCD-2345', qrPayload: 'payload' })).toMatchObject({
      status: 'pending',
      pairingCode: 'ABCD-2345',
      qrPayload: 'payload',
      qrStatus: 'waiting',
    });
    expect(
      mapApiWhatsAppConnection({ ...API_WHATSAPP, status: 'unknown', qrStatus: 'unknown' }),
    ).toMatchObject({ status: 'unknown', qrStatus: 'unknown' });
    expect(
      mapApiWhatsAppConnection({ ...API_WHATSAPP, status: 'disconnected', qrStatus: 'unknown' }),
    ).toMatchObject({ status: 'disconnected', qrStatus: 'unknown' });
    expect(mapApiSubscription(API_SUBSCRIPTION)).toMatchObject({
      stayId: 'stay-1',
      planName: 'اشتراك Stay',
      monthlyPriceSar: null,
      lockedMonths: null,
      upfrontMonths: null,
      upfrontTotalSar: null,
      setupFeeWaived: null,
      status: 'active',
    });
    expect(
      mapApiSubscription({
        stayId: 'stay-2',
        status: 'active',
        planSar: 321,
        upfrontSar: 654,
        trialEndsAt: null,
        priceLockedUntil: null,
      }),
    ).toMatchObject({
      monthlyPriceSar: 321,
      upfrontTotalSar: 654,
    });
  });

  it('normalizes malformed nested values and builds clean write bodies', () => {
    expect(
      mapApiApartment({
        ...API_APARTMENTS[0]!,
        blockedDates: ['2026-12-23', ' 2026-12-23 ', '', 4 as unknown as string],
      }).blockedDates,
    ).toEqual(['2026-12-23']);
    expect(
      mapApiStay({ ...API_STAY, checkInTime: '', checkOutTime: '' }),
    ).toMatchObject({ checkInTime: '15:00', checkOutTime: '12:00' });
    expect(
      toApiApartmentBody({
        name: ' شقة ',
        city: ' الرياض ',
        district: ' حي ',
        locationUrl: ' https://maps.google.com/?q=x ',
        pricePerNightSar: 420,
        maxGuests: 4,
        bedrooms: 2,
        bathrooms: 2,
        blockedDates: ['2026-12-25', '2026-12-20', '2026-12-25'],
        unitNumber: ' 101 ',
        buildingOrFloor: ' الدور الثاني ',
        accessCode: ' TEST-ONLY-CODE ',
        wifiNetworkName: ' TEST-ONLY-WIFI ',
        wifiPassword: ' TEST-ONLY-PASS ',
        additionalEntryInstructions: ' تعليمات ',
      }),
    ).toMatchObject({
      name: 'شقة',
      blockedDates: ['2026-12-20', '2026-12-25'],
      unitNumber: '101',
      buildingOrFloor: 'الدور الثاني',
      accessCode: 'TEST-ONLY-CODE',
      wifiNetworkName: 'TEST-ONLY-WIFI',
      wifiPassword: 'TEST-ONLY-PASS',
      additionalEntryInstructions: 'تعليمات',
    });
    expect(
      toApiCreateBookingBody({
        guestName: ' ضيف ',
        guestPhone: ' 0551234567 ',
        apartmentId: 'apt-yasmin',
        checkIn: '2026-12-20',
        checkOut: '2026-12-22',
        source: 'manual',
        notes: ' ملاحظة ',
      }),
    ).toEqual({
      guestName: 'ضيف',
      guestPhone: '0551234567',
      apartmentId: 'apt-yasmin',
      checkIn: '2026-12-20',
      checkOut: '2026-12-22',
      coordinatorId: null,
      notes: 'ملاحظة',
    });
    const stayBody = toApiStayBody({
      stayName: ' صاحي ',
      city: ' الرياض ',
      description: ' وصف ',
      supportPhone: ' 0551234567 ',
      alertPhone: ' 0500000001 ',
      checkInTime: '15:00',
      checkOutTime: '12:00',
      paymentInstructions: ' تعليمات ',
      bankName: ' بنك تجريبي ',
      accountName: ' صاحي للشقق ',
      iban: ' sa00 0000 0000 0000 0000 0000 ',
      staffHandoffEnabled: true,
    });
    expect(stayBody).not.toHaveProperty('ownerPhone');
    expect(stayBody).not.toHaveProperty('whatsappStatus');
    expect(stayBody).not.toHaveProperty('location');
    expect(stayBody).not.toHaveProperty('mapsUrl');
    expect(stayBody).toMatchObject({
      name: 'صاحي',
      ownerAlertNumber: '0500000001',
      bankName: 'بنك تجريبي',
      accountName: 'صاحي للشقق',
      iban: 'SA0000000000000000000000',
      staffHandoffEnabled: true,
    });
    expect(blockedDatesFromRange('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
  });
});

describe('API repositories', () => {
  it('reads all stay collections and sends bearer auth', async () => {
    const mock = installApiMock(defaultApiHandler());
    const { repositories } = apiClient('owner');
    const [apartments, coordinators, bookings, settings, subscription, whatsapp, botMessages] =
      await Promise.all([
        repositories.apartments.list(),
        repositories.coordinators.list(),
        repositories.bookings.list(),
        repositories.settings.get(),
        repositories.subscription.get(),
        repositories.whatsapp.get(),
        repositories.botMessages.list(),
      ]);
    expect(apartments).toHaveLength(2);
    expect(coordinators).toHaveLength(1);
    expect(bookings).toHaveLength(3);
    expect(settings.stayName).toBe('صاحي للشقق');
    expect(subscription.monthlyPriceSar).toBeNull();
    expect(whatsapp.status).toBe('connected');
    expect(botMessages).toHaveLength(API_BOT_MESSAGES.length);
    expect(mock.requests.map((request) => request.path).sort()).toEqual(
      [
        '/api/apartments',
        '/api/bot-messages',
        '/api/bookings',
        '/api/coordinators',
        '/api/stay',
        '/api/subscription',
        '/api/whatsapp-link/status',
      ].sort(),
    );
    expect(mock.requests.every((request) => request.headers.Authorization === 'Bearer test-token')).toBe(
      true,
    );
  });

  it('hides owner alert numbers from reception settings, owner retains them', async () => {
    installApiMock(defaultApiHandler());
    const reception = await apiClient('reception').repositories.settings.get();
    expect(reception.alertPhone).toBe('');
    expect(reception.ownerPhone).toBe('');
    expect(reception.ownerAlertNumber).toBe('');
    const owner = await apiClient('owner').repositories.settings.get();
    expect(owner.alertPhone).toBe('+966 55 123 4567');
    expect(owner.ownerPhone).toBe('+966 55 123 4567');
    expect(owner.ownerAlertNumber).toBe('+966 55 123 4567');
  });

  it('owner writes hit the stay engine endpoints with mapped bodies', async () => {
    let bookingStatus: 'awaiting-payment' | 'confirmed' | 'cancelled' = 'awaiting-payment';
    const booking = { ...API_BOOKINGS[0]!, status: 'confirmed' as const };
    const mock = installApiMock((request: MockRequest): MockReply | undefined => {
      if (request.method === 'POST' && request.path === '/api/apartments') {
        return { status: 201, body: { ...API_APARTMENTS[0]!, id: 'apt-new', ...(request.body as object) } };
      }
      if (request.method === 'PUT' && request.path === '/api/apartments/apt-yasmin') {
        return { body: { ...API_APARTMENTS[0]!, ...(request.body as object) } };
      }
      if (request.method === 'DELETE' && request.path === '/api/apartments/apt-yasmin') {
        return { body: { ok: true } };
      }
      if (request.method === 'GET' && request.path === '/api/bookings') {
        return {
          body: [
            { ...API_BOOKINGS[0]!, id: 'booking-seed-1', status: bookingStatus },
            API_BOOKINGS[1]!,
          ],
        };
      }
      if (request.method === 'GET' && request.path === '/api/bookings/booking-seed-1') {
        return { body: { ...API_BOOKINGS[0]!, id: 'booking-seed-1', status: bookingStatus } };
      }
      if (request.method === 'POST' && request.path === '/api/bookings') {
        return { status: 201, body: { ...API_BOOKINGS[0]!, ...(request.body as object), id: 'booking-new', reference: 'SS-NEW123' } };
      }
      if (request.method === 'POST' && request.path === '/api/bookings/booking-seed-1/confirm') {
        bookingStatus = 'confirmed';
        return { body: { ...booking, id: 'booking-seed-1' } };
      }
      if (request.method === 'POST' && request.path === '/api/bookings/booking-seed-1/cancel') {
        bookingStatus = 'cancelled';
        return { body: { ...booking, id: 'booking-seed-1', status: 'cancelled' } };
      }
      if (
        request.method === 'POST' &&
        request.path === '/api/bookings/booking-seed-1/resend-confirmation'
      ) {
        return { body: { ...booking, id: 'booking-seed-1', confirmationDelivery: 'sent' } };
      }
      if (request.method === 'POST' && request.path === '/api/coordinators') {
        return { status: 201, body: { ...API_COORDINATORS[0]!, ...(request.body as object), id: 'coord-new' } };
      }
      if (request.method === 'PUT' && request.path === '/api/coordinators/coord-sara') {
        return { body: { ...API_COORDINATORS[0]!, ...(request.body as object) } };
      }
      if (request.method === 'DELETE' && request.path === '/api/coordinators/coord-sara') {
        return { body: { ok: true } };
      }
      if (request.method === 'PUT' && request.path === '/api/stay') {
        return { body: { ...API_STAY, ...(request.body as object) } };
      }
      if (request.method === 'PUT' && request.path === '/api/bot-messages/greeting') {
        return { body: { ok: true } };
      }
      if (request.method === 'DELETE' && request.path === '/api/bot-messages/greeting') {
        return { body: { ok: true } };
      }
      if (request.method === 'POST' && request.path === '/api/whatsapp-link/qr') {
        return {
          body: {
            status: 'pending',
            phoneNumber: API_WHATSAPP.phoneNumber,
            connectedAt: null,
            pairingCode: null,
            qrPayload: 'https://web.whatsapp.com/#engine-test-qr-new',
          },
        };
      }
      if (request.method === 'POST' && request.path === '/api/whatsapp-link/pairing-code') {
        return {
          body: {
            status: 'pending',
            phoneNumber: (request.body as { phoneNumber: string }).phoneNumber,
            connectedAt: null,
            pairingCode: 'WXYZ2345',
            qrPayload: null,
          },
        };
      }
      return undefined;
    });

    const { repositories } = apiClient('owner');
    expect(repositories.capabilities).toEqual({
      editApartments: true,
      editCoordinators: true,
      editSettings: true,
      updateBookingStatus: true,
      manageWhatsApp: false,
      manageWhatsAppLinking: true,
      manageMembers: true,
    });

    const aptInput = {
      name: 'شقة جديدة',
      city: 'الرياض',
      district: 'حي النخيل',
      locationUrl: 'https://maps.google.com/?q=new',
      pricePerNightSar: 400,
      maxGuests: 4,
      bedrooms: 2,
      bathrooms: 2,
      notes: '',
      blockedDates: [],
      unitNumber: '',
      buildingOrFloor: '',
      accessCode: '',
        wifiNetworkName: '',
      wifiPassword: '',
      additionalEntryInstructions: '',
    };
    expect((await repositories.apartments.create(aptInput)).id).toBe('apt-new');
    expect((await repositories.apartments.update('apt-yasmin', aptInput)).name).toBe('شقة جديدة');
    await repositories.apartments.delete('apt-yasmin');

    const createdBooking = await repositories.bookings.create({
      guestName: 'ضيف جديد',
      guestPhone: '0551111111',
      apartmentId: 'apt-yasmin',
      checkIn: '2026-12-20',
      checkOut: '2026-12-22',
      coordinatorId: 'coord-sara',
      notes: 'ملاحظة',
      source: 'manual',
      status: 'awaiting-payment',
    });
    expect(createdBooking.reference).toBe('SS-NEW123');
    const bookingPost = mock.requests.find(
      (request) => request.method === 'POST' && request.path === '/api/bookings',
    );
    expect(bookingPost?.body).not.toHaveProperty('status');
    expect((await repositories.bookings.confirm('booking-seed-1')).status).toBe('confirmed');
    expect((await repositories.bookings.get('booking-seed-1'))?.status).toBe('confirmed');
    expect((await repositories.bookings.cancel('booking-seed-1')).status).toBe('cancelled');
    expect((await repositories.bookings.get('booking-seed-1'))?.status).toBe('cancelled');
    expect((await repositories.bookings.resendConfirmation('booking-seed-1')).confirmationDelivery).toBe('sent');

    const coordInput = {
      name: 'منسق',
      phone: '0551112233',
      role: 'منسق',
      apartmentIds: ['apt-yasmin'],
      notes: '',
    };
    expect((await repositories.coordinators.create(coordInput)).id).toBe('coord-new');
    expect((await repositories.coordinators.update('coord-sara', coordInput)).name).toBe('منسق');
    await repositories.coordinators.delete('coord-sara');

    const updatedStay = await repositories.settings.update({
      stayName: 'صاحي للشقق الجديد',
      city: 'الرياض',
      description: '',
      supportPhone: '0551234567',
      alertPhone: '0500000001',
      checkInTime: '15:00',
      checkOutTime: '12:00',
      paymentInstructions: 'حوّل المبلغ.',
      bankName: 'بنك تجريبي',
      accountName: 'صاحي للشقق',
      iban: 'SA0000000000000000000000',
      staffHandoffEnabled: true,
    });
    expect(updatedStay.stayName).toBe('صاحي للشقق الجديد');
    expect(updatedStay.alertPhone).toBe('0500000001');
    expect(updatedStay.ownerAlertNumber).toBe('0500000001');
    expect(updatedStay.bankName).toBe('بنك تجريبي');
    expect(updatedStay.iban).toBe('SA0000000000000000000000');
    expect(updatedStay.staffHandoffEnabled).toBe(true);

    await repositories.botMessages.update('greeting', 'هلا في {{اسم_الضيف}}');
    await repositories.botMessages.reset('greeting');
    const qr = await repositories.whatsapp.requestQr();
    expect(qr).toMatchObject({
      status: 'pending',
      pairingCode: null,
      qrPayload: 'https://web.whatsapp.com/#engine-test-qr-new',
    });
    const pairing = await repositories.whatsapp.requestPairingCode('+966 50 123 4567');
    expect(pairing).toMatchObject({
      status: 'pending',
      phoneNumber: '+966 50 123 4567',
      pairingCode: 'WXYZ2345',
      qrPayload: null,
    });

    const apartmentPut = mock.requests.find(
      (request) => request.method === 'PUT' && request.path === '/api/apartments/apt-yasmin',
    );
    expect(apartmentPut?.body).toMatchObject({ locationUrl: expect.stringContaining('maps') });
    for (const key of ['latitude', 'longitude', 'notes', 'parkingInstructions', 'entryMethod'])
      expect(apartmentPut?.body).not.toHaveProperty(key);
    const stayPut = mock.requests.find(
      (request) => request.method === 'PUT' && request.path === '/api/stay',
    );
    expect(stayPut?.body).not.toHaveProperty('ownerPhone');
    expect(stayPut?.body).not.toHaveProperty('location');
    expect(stayPut?.body).not.toHaveProperty('mapsUrl');
    expect(stayPut?.body).toMatchObject({
      staffHandoffEnabled: true,
      ownerAlertNumber: '0500000001',
      bankName: 'بنك تجريبي',
      accountName: 'صاحي للشقق',
      iban: 'SA0000000000000000000000',
    });
    expect(
      mock.requests.find(
        (request) => request.method === 'POST' && request.path === '/api/whatsapp-link/pairing-code',
      )?.body,
    ).toEqual({ phoneNumber: '+966 50 123 4567' });
    expect(mock.requests.some((request) => request.path === '/api/logout')).toBe(false);
  });

  it('blocks reception writes and entry-secret access with no network call', async () => {
    const mock = installApiMock((request) => {
      if (request.method === 'GET' && request.path === '/api/apartments') {
        return {
          body: [{ ...API_APARTMENTS[0]!, unitNumber: 'TEST-ONLY-UNIT', accessCode: 'TEST-ONLY-CODE', wifiPassword: 'TEST-ONLY-PASS' }],
        };
      }
      if (request.method === 'GET' && request.path === '/api/whatsapp-link/status') {
        return {
          body: {
            status: 'pending',
            qrStatus: 'waiting',
            phoneNumber: '',
            connectedAt: null,
            pairingCode: 'TEST-ONLY-CODE',
            qrPayload: 'TEST-ONLY-QR',
          },
        };
      }
      return defaultApiHandler()(request);
    });
    const { repositories } = apiClient('reception');
    expect(repositories.capabilities.editApartments).toBe(false);
    expect(repositories.capabilities.updateBookingStatus).toBe(false);
    expect(repositories.capabilities.manageWhatsAppLinking).toBe(false);
    const listed = await repositories.apartments.list();
    expect(listed[0]).toMatchObject({
      unitNumber: '',
      buildingOrFloor: '',
      accessCode: '',
        wifiNetworkName: '',
      wifiPassword: '',
      additionalEntryInstructions: '',
    });
    expect(JSON.stringify(listed)).not.toContain('TEST-ONLY-CODE');
    const connection = await repositories.whatsapp.get();
    expect(connection).toMatchObject({ status: 'pending', qrStatus: 'waiting' });
    expect(connection.qrPayload).toBeNull();
    expect(connection.pairingCode).toBeNull();
    const callsBeforeWrites = mock.requests.length;
    await expect(
      repositories.bookings.create({
        guestName: 'ضيف',
        guestPhone: '0500000000',
        apartmentId: 'apt-yasmin',
        checkIn: '2026-12-26',
        checkOut: '2026-12-27',
        source: 'manual',
        status: 'confirmed',
      }),
    ).rejects.toMatchObject({ status: 403, code: 'forbidden' });
    await expect(repositories.bookings.confirm('booking-2')).rejects.toMatchObject({
      status: 403,
      code: 'forbidden',
    });
    await expect(repositories.bookings.cancel('booking-2')).rejects.toMatchObject({
      status: 403,
      code: 'forbidden',
    });
    await expect(repositories.bookings.resendConfirmation('booking-2')).rejects.toMatchObject({
      status: 403,
      code: 'forbidden',
    });
    await expect(repositories.whatsapp.requestQr()).rejects.toMatchObject({
      status: 403,
      code: 'forbidden',
    });
    await expect(repositories.whatsapp.requestPairingCode('0500000000')).rejects.toMatchObject({
      status: 403,
      code: 'forbidden',
    });
    expect(mock.requests).toHaveLength(callsBeforeWrites);
    await expect(
      repositories.apartments.create({
        name: 'x',
        city: 'الرياض',
        district: '',
        locationUrl: 'https://maps.google.com/?q=x',
        pricePerNightSar: 100,
        maxGuests: 1,
        bedrooms: 1,
        bathrooms: 1,
        blockedDates: [],
        unitNumber: '',
        buildingOrFloor: '',
        accessCode: '',
            wifiNetworkName: '',
        wifiPassword: '',
        additionalEntryInstructions: '',
      }),
    ).rejects.toBeInstanceOf(ApiError);
    await expect(repositories.bookings.confirm('booking-1')).rejects.toMatchObject({
      status: 403,
      code: 'forbidden',
    });
    expect(mock.requests).toHaveLength(callsBeforeWrites);
    const error = await repositories.bookings.confirm('booking-1').catch((caught) => caught);
    expect(toArabicErrorMessage(error)).toContain('صاحب حساب المنشأة');
  });

  it('surfaces API error codes and network failures as Arabic messages', async () => {
    installApiMock((request) => {
      if (request.path === '/api/apartments') return { status: 409, body: { error: 'apartment_blocked' } };
      if (request.path === '/api/bookings') return { status: 401, body: { error: 'unauthorized' } };
      if (request.path === '/api/stay') return { status: 500, body: { error: 'internal' } };
      return undefined;
    });
    const { repositories } = apiClient('owner');
    const blocked = await repositories.apartments.list().catch((caught) => caught);
    expect(blocked).toBeInstanceOf(ApiError);
    expect(toArabicErrorMessage(blocked)).toContain('الشقة مغلقة');

    const unauthorized = await repositories.bookings.list().catch((caught) => caught);
    expect(toArabicErrorMessage(unauthorized)).toContain('انتهت جلسة الدخول');

    const server = await repositories.settings.get().catch((caught) => caught);
    expect(toArabicErrorMessage(server)).toContain('خطأ في محرك صاحي للشقق');

    const entryErrors: Array<[string, string]> = [
      ['invalid_unit_number', 'رقم الوحدة'],
      ['invalid_building_or_floor', 'المبنى أو الدور'],
      ['invalid_access_code', 'رمز الدخول'],
      ['invalid_wifi_network_name', 'اسم شبكة الواي فاي'],
      ['invalid_wifi_password', 'كلمة مرور الواي فاي'],
      ['invalid_additional_entry_instructions', 'التعليمات الإضافية'],
      ['invalid_location_url', 'رابط موقع الشقة'],
      ['invalid_bank_name', 'اسم البنك'],
      ['invalid_account_name', 'اسم الحساب'],
      ['invalid_iban', 'رقم الآيبان'],
    ];
    for (const [code, expected] of entryErrors) {
      const message = toArabicErrorMessage(new ApiError(400, code));
      expect(message).toContain(expected);
      expect(message).not.toContain('TEST-ONLY');
    }

    const offline = new ApiClient({
      baseUrl: 'https://engine.example',
      getToken: () => null,
      fetchImpl: async () => {
        throw new TypeError('offline');
      },
    });
    const networkError = await offline.get('/api/stay').catch((caught) => caught);
    expect(networkError).toMatchObject({ code: 'network', status: 0 });
    expect(toArabicErrorMessage(networkError)).toContain('تعذّر الاتصال');
  });

  it('keeps WhatsApp status engine-owned over the API', async () => {
    installApiMock(defaultApiHandler());
    const { repositories } = apiClient('owner');
    await expect(repositories.whatsapp.setStatus('disconnected')).rejects.toBeInstanceOf(
      FeatureUnavailableError,
    );
    expect(repositories.capabilities.manageWhatsApp).toBe(false);
  });

  it('surfaces API errors and never invents a WhatsApp link when endpoints are unavailable', async () => {
    for (const status of [404, 405, 501]) {
      installApiMock(() => ({ status, body: { error: 'not_ready' } }));
      const { repositories } = apiClient('owner');

      const statusError = await repositories.whatsapp.get().catch((caught) => caught);
      expect(statusError).toBeInstanceOf(FeatureUnavailableError);
      expect(toArabicErrorMessage(statusError)).toContain('ربط واتساب غير متاح');

      const qrError = await repositories.whatsapp.requestQr().catch((caught) => caught);
      expect(qrError).toBeInstanceOf(FeatureUnavailableError);

      const pairingError = await repositories.whatsapp
        .requestPairingCode('+966 50 123 4567')
        .catch((caught) => caught);
      expect(pairingError).toBeInstanceOf(FeatureUnavailableError);
    }
  });

  it('shows the second-account blocked reason for 404 no_link_channel (STAY-03)', async () => {
    installApiMock(() => ({ status: 404, body: { error: 'no_link_channel' } }));
    const { repositories } = apiClient('owner');
    const statusError = await repositories.whatsapp.get().catch((caught) => caught);
    expect(statusError).toBeInstanceOf(FeatureUnavailableError);
    expect(toArabicErrorMessage(statusError)).toBe(
      'جلسة الربط مرتبطة بحساب آخر حاليًا. لا يمكن ربط أكثر من حساب بنفس الجلسة.',
    );
    const qrError = await repositories.whatsapp.requestQr().catch((caught) => caught);
    expect(toArabicErrorMessage(qrError)).toContain('مرتبطة بحساب آخر');
  });

  it('propagates other WhatsApp engine errors instead of falling back to fake data', async () => {
    installApiMock(() => ({ status: 500, body: { error: 'internal' } }));
    const { repositories } = apiClient('owner');

    await expect(repositories.whatsapp.get()).rejects.toBeInstanceOf(ApiError);
    await expect(repositories.whatsapp.requestQr()).rejects.toMatchObject({
      status: 500,
      code: 'internal',
    });
    await expect(
      repositories.whatsapp.requestPairingCode('+966 50 123 4567'),
    ).rejects.toBeInstanceOf(ApiError);
  });
});

describe('auth session', () => {
  it('stores the session in the given storage and clears it', () => {
    const storage = new MemoryStorage();
    expect(readSession(storage)).toBeNull();
    writeSession({ token: 'abc', role: 'owner', stayId: 'stay-1' }, storage);
    expect(storage.getItem('sahi.stay.session.v1')).toContain('abc');
    expect(readSession(storage)).toEqual({ token: 'abc', role: 'owner', stayId: 'stay-1' });
    clearSession(storage);
    expect(readSession(storage)).toBeNull();

    storage.setItem('sahi.stay.session.v1', JSON.stringify({ token: 'abc', role: 'unknown_role' }));
    expect(readSession(storage)).toBeNull();
  });

  it('normalizes unknown API error statuses and handles 401 unauthorized callback', async () => {
    let unauthorizedCalled = false;
    const client = new ApiClient({
      baseUrl: 'https://engine.example/',
      getToken: () => 'token',
      onUnauthorized: () => {
        unauthorizedCalled = true;
      },
      fetchImpl: async () =>
        new Response(JSON.stringify({ error: 'forbidden' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        }),
    });
    const error = await client.get('/api/stay').catch((caught) => caught);
    expect(error).toMatchObject({ status: 403, code: 'forbidden' });
    expect(unauthorizedCalled).toBe(false);
    expect(toArabicErrorMessage(error)).toContain('ما عندك صلاحية');

    const unauthorizedClient = new ApiClient({
      baseUrl: 'https://engine.example',
      getToken: () => 'token',
      onUnauthorized: () => {
        unauthorizedCalled = true;
      },
      fetchImpl: async () => new Response('', { status: 401 }),
    });
    await expect(unauthorizedClient.get('/api/stay')).rejects.toMatchObject({
      status: 401,
      code: 'unauthorized',
    });
    expect(unauthorizedCalled).toBe(true);
  });
});

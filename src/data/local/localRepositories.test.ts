import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/errors';
import { STORAGE_KEY } from './LocalDatabase';
import { createLocalRepositories } from './createLocalRepositories';
import {
  BookingConflictError,
  FeatureUnavailableError,
  InvalidReferenceError,
  RecordInUseError,
} from '../errors';
import { toArabicErrorMessage } from '../api/errors';
import { MemoryStorage } from '../../test/memoryStorage';

const TODAY = '2026-12-19';
const NOW = new Date('2026-12-19T07:00:00.000Z');

function setup(storage = new MemoryStorage()) {
  return {
    storage,
    repositories: createLocalRepositories({ storage, today: TODAY, now: () => NOW }),
  };
}

function apartmentInput(overrides: Partial<Parameters<ReturnType<typeof createLocalRepositories>['apartments']['create']>[0]> = {}) {
  return {
    name: 'شقة النخيل',
    city: 'الرياض',
    district: 'حي النخيل',
    locationUrl: 'https://maps.google.com/?q=nakhil',
    pricePerNightSar: 300,
    maxGuests: 2,
    bedrooms: 1,
    bathrooms: 1,
    notes: '',
    blockedDates: [],
    unitNumber: '',
    buildingOrFloor: '',
    entryMethod: '',
    accessCode: '',
    parkingInstructions: '',
    wifiNetworkName: '',
    wifiPassword: '',
    additionalEntryInstructions: '',
    ...overrides,
  };
}

describe('local repositories', () => {
  it('seeds the demo stay dataset and persists it under the stay storage key', async () => {
    const { repositories, storage } = setup();
    const [apartments, coordinators, bookings, settings, subscription, whatsapp] =
      await Promise.all([
        repositories.apartments.list(),
        repositories.coordinators.list(),
        repositories.bookings.list(),
        repositories.settings.get(),
        repositories.subscription.get(),
        repositories.whatsapp.get(),
      ]);
    expect(apartments).toHaveLength(5);
    expect(apartments.map((item) => item.pricePerNightSar)).toEqual([420, 260, 650, 520, 380]);
    expect(apartments.find((item) => item.id === 'apt-narjis')?.blockedDates).toEqual([
      '2026-12-23',
      '2026-12-24',
    ]);
    expect(apartments.find((item) => item.id === 'apt-hittin')?.blockedDates).toEqual([
      '2026-12-26',
    ]);
    expect(coordinators).toHaveLength(3);
    expect(bookings).toHaveLength(10);
    expect(bookings.filter((item) => item.paymentProofUrl === '/proofs/mock-transfer.svg')).toHaveLength(3);
    expect(settings.stayName).toBe('صاحي للشقق');
    expect(settings.staffHandoffEnabled).toBe(false);
    expect(subscription).toMatchObject({
      planName: 'الباقة التأسيسية',
      monthlyPriceSar: 249,
      lockedMonths: 12,
      upfrontMonths: 3,
      upfrontTotalSar: 747,
      status: 'active',
    });
    expect(whatsapp.status).toBe('connected');
    expect(storage.getItem(STORAGE_KEY)).not.toBeNull();
    expect(repositories.capabilities).toEqual({
      editApartments: true,
      editCoordinators: true,
      editSettings: true,
      updateBookingStatus: true,
      manageWhatsApp: true,
    });
  });

  it('creates, updates and deletes apartments with upcoming-booking guard', async () => {
    const { repositories, storage } = setup();
    const created = await repositories.apartments.create(
      apartmentInput({ name: '  شقة النخيل  ', blockedDates: ['2026-12-28', '2026-12-27', '2026-12-27'] }),
    );
    expect(created.name).toBe('شقة النخيل');
    expect(created.blockedDates).toEqual(['2026-12-27', '2026-12-28']);
    expect(created.stayId).toBe('stay-sahi-riyadh');

    const updated = await repositories.apartments.update(
      created.id,
      apartmentInput({ name: 'شقة النخيل المطلة', pricePerNightSar: 350 }),
    );
    expect(updated.name).toBe('شقة النخيل المطلة');
    expect(updated.pricePerNightSar).toBe(350);

    // Persisted across a fresh instance backed by the same storage.
    const reloaded = createLocalRepositories({ storage, today: TODAY, now: () => NOW });
    expect((await reloaded.apartments.list()).some((item) => item.id === created.id)).toBe(true);

    await expect(repositories.apartments.delete('apt-yasmin')).rejects.toBeInstanceOf(
      RecordInUseError,
    );
    const guardError = await repositories.apartments.delete('apt-yasmin').catch((error) => error);
    expect(toArabicErrorMessage(guardError)).toContain('حجوزات قادمة');

    await repositories.apartments.delete(created.id);
    expect((await repositories.apartments.list()).some((item) => item.id === created.id)).toBe(false);

    await expect(
      repositories.apartments.update('apt-missing', apartmentInput()),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('persists and clears apartment entry details and fills older snapshots with empty strings', async () => {
    const { repositories, storage } = setup();
    const created = await repositories.apartments.create(
      apartmentInput({
        name: 'شقة الدخول',
        unitNumber: '  TEST-ONLY-UNIT-101  ',
        buildingOrFloor: '  TEST-ONLY-BUILDING / الدور 2  ',
        entryMethod: '  TEST-ONLY-METHOD  ',
        accessCode: '  TEST-ONLY-CODE-0000  ',
        parkingInstructions: '  TEST-ONLY-PARKING 7  ',
        wifiNetworkName: '  TEST-ONLY-WIFI  ',
        wifiPassword: '  TEST-ONLY-PASS-0000  ',
        additionalEntryInstructions: '  TEST-ONLY-EXTRA\nسطر ثاني  ',
      }),
    );
    expect(created).toMatchObject({
      unitNumber: 'TEST-ONLY-UNIT-101',
      buildingOrFloor: 'TEST-ONLY-BUILDING / الدور 2',
      entryMethod: 'TEST-ONLY-METHOD',
      accessCode: 'TEST-ONLY-CODE-0000',
      parkingInstructions: 'TEST-ONLY-PARKING 7',
      wifiNetworkName: 'TEST-ONLY-WIFI',
      wifiPassword: 'TEST-ONLY-PASS-0000',
      additionalEntryInstructions: 'TEST-ONLY-EXTRA\nسطر ثاني',
    });

    const reloaded = createLocalRepositories({ storage, today: TODAY, now: () => NOW });
    const saved = (await reloaded.apartments.list()).find((item) => item.id === created.id);
    expect(saved).toMatchObject({
      unitNumber: 'TEST-ONLY-UNIT-101',
      accessCode: 'TEST-ONLY-CODE-0000',
      wifiPassword: 'TEST-ONLY-PASS-0000',
    });

    const cleared = await reloaded.apartments.update(
      created.id,
      apartmentInput({
        name: 'شقة الدخول',
        unitNumber: 'TEST-ONLY-UNIT-101',
        accessCode: '   ',
        wifiPassword: '',
        wifiNetworkName: 'TEST-ONLY-WIFI',
      }),
    );
    expect(cleared.accessCode).toBe('');
    expect(cleared.wifiPassword).toBe('');
    expect(cleared.unitNumber).toBe('TEST-ONLY-UNIT-101');
    expect(cleared.wifiNetworkName).toBe('TEST-ONLY-WIFI');

    const raw = JSON.parse(storage.getItem(STORAGE_KEY)!) as {
      apartments: Record<string, unknown>[];
    };
    for (const apartment of raw.apartments) {
      delete apartment.unitNumber;
      delete apartment.buildingOrFloor;
      delete apartment.entryMethod;
      delete apartment.accessCode;
      delete apartment.parkingInstructions;
      delete apartment.wifiNetworkName;
      delete apartment.wifiPassword;
      delete apartment.additionalEntryInstructions;
    }
    storage.setItem(STORAGE_KEY, JSON.stringify(raw));
    const legacy = createLocalRepositories({ storage, today: TODAY, now: () => NOW });
    const legacyApartment = (await legacy.apartments.list())[0];
    expect(legacyApartment).toMatchObject({
      unitNumber: '',
      buildingOrFloor: '',
      entryMethod: '',
      accessCode: '',
      parkingInstructions: '',
      wifiNetworkName: '',
      wifiPassword: '',
      additionalEntryInstructions: '',
    });
  });

  it('validates booking creation dates, references, blocked nights and overlaps', async () => {
    const { repositories } = setup();
    const base = {
      guestName: 'نورة الحربي',
      guestPhone: '0551234567',
      apartmentId: 'apt-yasmin',
      checkIn: '2026-12-23',
      checkOut: '2026-12-25',
      source: 'manual' as const,
    };

    await expect(
      repositories.bookings.create({ ...base, checkOut: '2026-12-23' }),
    ).rejects.toBeInstanceOf(InvalidReferenceError);
    await expect(
      repositories.bookings.create({ ...base, checkIn: 'bad-date' }),
    ).rejects.toBeInstanceOf(InvalidReferenceError);
    await expect(
      repositories.bookings.create({ ...base, apartmentId: 'apt-missing' }),
    ).rejects.toBeInstanceOf(InvalidReferenceError);
    await expect(
      repositories.bookings.create({ ...base, coordinatorId: 'coord-missing' }),
    ).rejects.toBeInstanceOf(InvalidReferenceError);

    const blockedError = await repositories.bookings
      .create({ ...base, apartmentId: 'apt-narjis', checkIn: '2026-12-23', checkOut: '2026-12-25' })
      .catch((error) => error);
    expect(blockedError).toBeInstanceOf(ApiError);
    expect((blockedError as ApiError).code).toBe('apartment_blocked');

    const created = await repositories.bookings.create({
      ...base,
      apartmentId: 'apt-yasmin',
      checkIn: '2026-12-24',
      checkOut: '2026-12-26',
      coordinatorId: 'coord-sara',
      notes: '  وصول متأخر  ',
      status: 'confirmed',
    });
    expect(created).toMatchObject({
      reference: expect.stringMatching(/^SS-[A-Z0-9]{6}$/),
      nights: 2,
      totalSar: 840,
      status: 'confirmed',
      source: 'manual',
      coordinatorName: 'سارة الحربي',
      notes: 'وصول متأخر',
      apartmentName: 'شقة الياسمين',
    });

    await expect(
      repositories.bookings.create({
        ...base,
        apartmentId: 'apt-yasmin',
        checkIn: '2026-12-25',
        checkOut: '2026-12-27',
      }),
    ).rejects.toBeInstanceOf(BookingConflictError);

    const conflictError = await repositories.bookings
      .create({
        ...base,
        apartmentId: 'apt-yasmin',
        checkIn: '2026-12-25',
        checkOut: '2026-12-27',
      })
      .catch((error) => error);
    expect(toArabicErrorMessage(conflictError)).toContain('محجوزة');
  });

  it('confirms and cancels bookings; cancelling frees the nights for rebooking', async () => {
    const { repositories } = setup();
    const created = await repositories.bookings.create({
      guestName: 'نورة الحربي',
      guestPhone: '0551234567',
      apartmentId: 'apt-narjis',
      checkIn: '2026-12-19',
      checkOut: '2026-12-21',
      source: 'whatsapp',
      paymentProofUrl: '/proofs/mock-transfer.svg',
    });
    expect(created.status).toBe('awaiting-payment');

    const confirmed = await repositories.bookings.confirm(created.id);
    expect(confirmed.status).toBe('confirmed');
    expect((await repositories.bookings.get(created.id))?.status).toBe('confirmed');

    const cancelled = await repositories.bookings.cancel(created.id);
    expect(cancelled.status).toBe('cancelled');

    const rebooked = await repositories.bookings.create({
      guestName: 'ضيف آخر',
      guestPhone: '0559999999',
      apartmentId: 'apt-narjis',
      checkIn: '2026-12-19',
      checkOut: '2026-12-21',
      source: 'manual',
    });
    expect(rebooked.status).toBe('awaiting-payment');

    await expect(repositories.bookings.confirm('missing')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(repositories.bookings.cancel('missing')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('creates, updates and deletes coordinators with booking guard', async () => {
    const { repositories } = setup();
    const created = await repositories.coordinators.create({
      name: '  عبدالعزيز الشهري  ',
      phone: '0556667777',
      role: 'منسق ميداني',
      apartmentIds: ['apt-yasmin', 'apt-yasmin'],
      notes: '',
    });
    expect(created.name).toBe('عبدالعزيز الشهري');
    expect(created.apartmentIds).toEqual(['apt-yasmin']);

    const updated = await repositories.coordinators.update(created.id, {
      name: 'عبدالعزيز الشهري',
      phone: '0556667778',
      role: 'مشرف مناوب',
      apartmentIds: [],
      notes: 'مناوب ليلي',
    });
    expect(updated.phone).toBe('0556667778');
    expect(updated.notes).toBe('مناوب ليلي');

    await expect(repositories.coordinators.delete('coord-sara')).rejects.toBeInstanceOf(
      RecordInUseError,
    );
    await repositories.coordinators.delete(created.id);
    expect((await repositories.coordinators.list()).some((item) => item.id === created.id)).toBe(
      false,
    );
    await expect(
      repositories.coordinators.update('missing', {
        name: 'x',
        phone: '0556667777',
        role: 'x',
        apartmentIds: [],
        notes: '',
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('updates editable stay settings and keeps read-only fields untouched', async () => {
    const { repositories } = setup();
    const before = await repositories.settings.get();
    const updated = await repositories.settings.update({
      stayName: 'صاحي للشقق الرياض',
      city: 'الرياض',
      description: 'وصف جديد',
      location: 'حي الملقا',
      mapsUrl: 'https://maps.app.goo.gl/new-location',
      supportPhone: '0550000000',
      checkInTime: '16:00',
      checkOutTime: '11:00',
      paymentInstructions: 'حوّل المبلغ ثم أرسل الإيصال.',
      staffHandoffEnabled: true,
    });
    expect(updated.stayName).toBe('صاحي للشقق الرياض');
    expect(updated.checkInTime).toBe('16:00');
    expect(updated.checkOutTime).toBe('11:00');
    expect(updated.staffHandoffEnabled).toBe(true);
    expect(updated.ownerAlertNumber).toBe(before.ownerAlertNumber);
    expect(updated.whatsappNumber).toBe(before.whatsappNumber);
    expect(updated.whatsappStatus).toBe(before.whatsappStatus);

    await expect(
      repositories.settings.update({
        stayName: 'صاحي للشقق',
        city: 'الرياض',
        description: '',
        location: 'حي الملقا',
        mapsUrl: '',
        supportPhone: '',
        checkInTime: '16:00',
        checkOutTime: '11:00',
        paymentInstructions: 'حوّل المبلغ.',
        staffHandoffEnabled: false,
      }),
    ).rejects.toMatchObject({ code: 'maps_url_required' });
    await expect(
      repositories.settings.update({
        stayName: 'صاحي للشقق',
        city: 'الرياض',
        description: '',
        location: 'حي الملقا',
        mapsUrl: 'https://example.com/maps',
        supportPhone: '',
        checkInTime: '16:00',
        checkOutTime: '11:00',
        paymentInstructions: 'حوّل المبلغ.',
        staffHandoffEnabled: false,
      }),
    ).rejects.toMatchObject({ code: 'invalid_maps_url' });
    await expect(
      repositories.settings.update({
        stayName: 'صاحي للشقق',
        city: 'الرياض',
        description: '',
        location: 'حي الملقا',
        mapsUrl: 'https://maps.google.com/?q=stay',
        supportPhone: '',
        checkInTime: '25:00',
        checkOutTime: '11:00',
        paymentInstructions: 'حوّل المبلغ.',
        staffHandoffEnabled: false,
      }),
    ).rejects.toMatchObject({ code: 'invalid_time' });
    await expect(
      repositories.settings.update({
        stayName: 'صاحي للشقق',
        city: 'الرياض',
        description: '',
        location: 'حي الملقا',
        mapsUrl: 'https://maps.google.com/?q=stay',
        supportPhone: 'abc',
        checkInTime: '16:00',
        checkOutTime: '11:00',
        paymentInstructions: 'حوّل المبلغ.',
        staffHandoffEnabled: false,
      }),
    ).rejects.toMatchObject({ code: 'invalid_phone' });
  });

  it('pairs with QR or an 8-character code and updates the WhatsApp connection status', async () => {
    const { repositories } = setup();
    expect((await repositories.whatsapp.get()).status).toBe('connected');

    const pendingQr = await repositories.whatsapp.requestQr();
    expect(pendingQr.status).toBe('pending');
    expect(pendingQr.qrPayload).toContain('sahi-stay://whatsapp-link?token=');
    expect(pendingQr.pairingCode).toBeNull();
    expect((await repositories.settings.get()).whatsappStatus).toBe('pending');

    const pendingCode = await repositories.whatsapp.requestPairingCode('+966 50 123 4567');
    expect(pendingCode).toMatchObject({
      status: 'pending',
      phoneNumber: '+966 50 123 4567',
      qrPayload: null,
    });
    expect(pendingCode.pairingCode).toMatch(/^[A-Z0-9]{8}$/);
    expect((await repositories.whatsapp.get()).pairingCode).toBe(pendingCode.pairingCode);

    const disconnected = await repositories.whatsapp.setStatus('disconnected');
    expect(disconnected).toMatchObject({
      status: 'disconnected',
      connectedAt: null,
      pairingCode: null,
      qrPayload: null,
    });
    expect((await repositories.settings.get()).whatsappStatus).toBe('disconnected');

    const reconnected = await repositories.whatsapp.setStatus('connected');
    expect(reconnected.status).toBe('connected');
    expect(reconnected.connectedAt).toBe(NOW.toISOString());
    expect(reconnected.pairingCode).toBeNull();
    expect((await repositories.settings.get()).whatsappStatus).toBe('connected');
  });

  it('updates and resets bot messages with template validation', async () => {
    const { repositories } = setup();
    const messages = await repositories.botMessages.list();
    expect(messages).toHaveLength(11);
    expect(messages[0]?.key).toBe('greeting');

    await repositories.botMessages.update('greeting', 'هلا في {{اسم_الضيف}}');
    const updated = (await repositories.botMessages.list()).find((item) => item.key === 'greeting');
    expect(updated).toMatchObject({
      template: 'هلا في {{اسم_الضيف}}',
      isModified: true,
      updatedBy: 'owner',
      updatedAt: NOW.toISOString(),
    });

    await expect(repositories.botMessages.update('greeting', '')).rejects.toMatchObject({
      code: 'empty_template',
    });
    await expect(
      repositories.botMessages.update('greeting', 'هلا في {{اسم_المدينة}}'),
    ).rejects.toMatchObject({ code: 'unknown_variable' });
    await expect(repositories.botMessages.update('greeting', 'هلا بك')).rejects.toMatchObject({
      code: 'required_variable_missing',
    });
    await expect(
      repositories.botMessages.update('greeting', 'هلا في {{اسم_الضيف}} https://x.com'),
    ).rejects.toMatchObject({ code: 'links_not_allowed' });
    await expect(
      repositories.botMessages.update('greeting', 'هلا في {{اسم_الضيف}} ' + 'x'.repeat(500)),
    ).rejects.toMatchObject({ code: 'template_too_long' });

    // The location link variable is explicitly allowed.
    await repositories.botMessages.update(
      'booking_confirmed',
      'موقع {{اسم_الشقة}}: {{رابط_الموقع}} — حجز {{رقم_الحجز}} من {{تاريخ_الوصول}} إلى {{تاريخ_المغادرة}} ({{عدد_الليالي}}) بإجمالي {{المبلغ_الإجمالي}}.',
    );
    expect(
      (await repositories.botMessages.list()).find((item) => item.key === 'booking_confirmed')
        ?.isModified,
    ).toBe(true);

    await repositories.botMessages.reset('greeting');
    const reset = (await repositories.botMessages.list()).find((item) => item.key === 'greeting');
    expect(reset).toMatchObject({
      isModified: false,
      updatedBy: null,
      updatedAt: null,
    });
    expect(reset?.template).toBe(reset?.defaultTemplate);
  });

  it('keeps unrelated collections intact when a mutation fails', async () => {
    const { repositories } = setup();
    const before = await repositories.bookings.list();
    await expect(
      repositories.bookings.create({
        guestName: 'ضيف',
        guestPhone: '0555555555',
        apartmentId: 'apt-yasmin',
        checkIn: '2026-12-19',
        checkOut: '2026-12-21',
        source: 'manual',
      }),
    ).rejects.toBeInstanceOf(BookingConflictError);
    expect(await repositories.bookings.list()).toEqual(before);
    expect(toArabicErrorMessage(new FeatureUnavailableError('غير متاح'))).toBe('غير متاح');
  });
});

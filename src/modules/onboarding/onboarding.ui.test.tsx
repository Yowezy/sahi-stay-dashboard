import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { createLocalRepositories, type Repositories } from '../../data';
import {
  OnboardingIncompleteError,
  type OnboardingStatus,
} from '../../data/repositories/OnboardingRepository';
import type {
  Apartment,
  StaySettings,
  StaySettingsUpdate,
  WhatsAppConnection,
} from '../../data/types';
import { MemoryStorage } from '../../test/memoryStorage';
import {
  installAuthApiMock,
  seedAuthSession,
  TEST_AUTH_TOKEN,
  TEST_ORG_A,
} from '../../test/authMock';
import { OnboardingWaitingScreen } from './OnboardingGateScreens';
import { OnboardingPage } from './OnboardingPage';

afterEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});

function makeStatus(overrides: Partial<OnboardingStatus> = {}): OnboardingStatus {
  return {
    completed: false,
    completedAt: null,
    skipped: false,
    skippedAt: null,
    canActivate: false,
    steps: {
      apartment: { done: false, apartmentCount: 0 },
      payment: {
        done: false,
        missing: ['bank_name', 'account_name', 'iban', 'alert_phone'],
      },
      whatsapp: { done: false, status: 'disconnected' },
    },
    ...overrides,
  };
}

const ALL_DONE_STATUS = makeStatus({
  canActivate: true,
  steps: {
    apartment: { done: true, apartmentCount: 1 },
    payment: { done: true, missing: [] },
    whatsapp: { done: true, status: 'connected' },
  },
});

function makeSettings(overrides: Partial<StaySettings> = {}): StaySettings {
  return {
    stayId: 'stay-1',
    stayName: 'منشأة الاختبار',
    city: 'الرياض',
    description: '',
    ownerPhone: '',
    ownerAlertNumber: '',
    alertPhone: '',
    alertPhoneConfigured: false,
    supportPhone: '',
    checkInTime: '15:00',
    checkOutTime: '12:00',
    paymentInstructions: '',
    bankName: '',
    accountName: '',
    iban: '',
    whatsappStatus: 'disconnected',
    whatsappNumber: '',
    staffHandoffEnabled: false,
    ...overrides,
  };
}

function makeApartment(overrides: Partial<Apartment> = {}): Apartment {
  return {
    id: 'apt-1',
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
    unitNumber: '',
    buildingOrFloor: '',
    accessCode: '',
    wifiNetworkName: '',
    wifiPassword: '',
    additionalEntryInstructions: '',
    createdAt: '2026-12-01T08:00:00.000Z',
    ...overrides,
  };
}

function makeConnection(overrides: Partial<WhatsAppConnection> = {}): WhatsAppConnection {
  return {
    status: 'disconnected',
    phoneNumber: '',
    connectedAt: null,
    pairingCode: null,
    qrPayload: null,
    qrStatus: 'disconnected',
    ...overrides,
  };
}

interface StubOptions {
  apartments?: Apartment[];
  settings?: StaySettings;
  connection?: WhatsAppConnection;
  status?: OnboardingStatus;
  requestQrResult?: WhatsAppConnection;
  requestPairingResult?: WhatsAppConnection;
  activateResult?: OnboardingStatus;
  activateError?: unknown;
  skipResult?: OnboardingStatus;
  skipError?: unknown;
  updateSettingsResult?: StaySettings;
}

function stubRepositories(options: StubOptions = {}) {
  const base = createLocalRepositories({ storage: new MemoryStorage() });
  const settings = options.settings ?? makeSettings();
  const status = options.status ?? makeStatus();
  const createApartment = vi.fn(async () => makeApartment());
  const updateApartment = vi.fn(async () => makeApartment());
  const updateSettings = vi.fn(async (_input: StaySettingsUpdate) => options.updateSettingsResult ?? settings);
  const requestQr = vi.fn(
    async () =>
      options.requestQrResult ??
      makeConnection({ status: 'pending', qrPayload: 'test-qr-payload', qrStatus: 'waiting' }),
  );
  const requestPairingCode = vi.fn(
    async (_phoneNumber: string) =>
      options.requestPairingResult ??
      makeConnection({ status: 'pending', pairingCode: 'ABCD2345', qrStatus: 'waiting' }),
  );
  const activate = vi.fn(async () => {
    if (options.activateError) throw options.activateError;
    return (
      options.activateResult ??
      makeStatus({ ...ALL_DONE_STATUS, completed: true, completedAt: '2026-12-26T10:00:00.000Z' })
    );
  });
  const skip = vi.fn(async () => {
    if (options.skipError) throw options.skipError;
    return (
      options.skipResult ??
      makeStatus({
        ...status,
        skipped: true,
        skippedAt: '2026-12-31T09:00:00.000Z',
      })
    );
  });
  const repositories: Repositories = {
    ...base,
    apartments: {
      ...base.apartments,
      list: async () => options.apartments ?? [],
      create: createApartment,
      update: updateApartment,
    },
    settings: {
      get: async () => settings,
      update: updateSettings,
    },
    whatsapp: {
      ...base.whatsapp,
      get: async () => options.connection ?? makeConnection(),
      requestQr,
      requestPairingCode,
    },
    onboarding: {
      get: async () => status,
      activate,
      skip,
    },
  };
  return { repositories, createApartment, updateApartment, updateSettings, requestQr, requestPairingCode, activate, skip };
}

function renderOnboarding(
  repositories: Repositories,
  status: OnboardingStatus,
  onActivated: (status: OnboardingStatus) => void = vi.fn(),
  onSkipped: (status: OnboardingStatus) => void = vi.fn(),
) {
  render(
    <OnboardingPage
      repositories={repositories}
      initialStatus={status}
      companyName="منشأة الاختبار"
      onActivated={onActivated}
      onSkipped={onSkipped}
      onLogout={vi.fn()}
    />,
  );
  return { onActivated, onSkipped };
}

describe('Onboarding step 1 (apartment)', () => {
  it('renders the stepper and blocks advancing while the apartment form is invalid', async () => {
    const { repositories, createApartment } = stubRepositories();
    renderOnboarding(repositories, makeStatus());

    expect(
      await screen.findByRole('heading', { name: 'بيانات الشقة', level: 2 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    expect(screen.queryByText(/خطوة 1 من 4/)).not.toBeInTheDocument();
    const stepper = screen.getByRole('navigation', { name: 'خطوات إعداد المنشأة' });
    const current = within(stepper).getByText('الشقة').closest('li');
    expect(current).toHaveAttribute('aria-current', 'step');
    const progress = within(stepper).getByRole('progressbar');
    expect(progress).toHaveAttribute('aria-valuenow', '1');
    expect(progress.querySelectorAll('[data-filled="true"]')).toHaveLength(1);
    expect(progress.querySelectorAll('[data-filled="false"]')).toHaveLength(3);
    // Stripe plus labels only: no numbered step circles.
    for (const label of ['الشقة', 'الدفع والتنبيهات', 'ربط واتساب', 'المراجعة والتفعيل']) {
      expect(within(stepper).getByText(label)).toBeInTheDocument();
    }
    for (const stepNumber of ['1', '2', '3', '4']) {
      expect(within(stepper).queryByText(stepNumber)).not.toBeInTheDocument();
    }
    expect(screen.getByText(/تقدر تضيف باقي الشقق/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'التالي' }));

    expect(await screen.findAllByText(/اسم الشقة مطلوب/)).not.toHaveLength(0);
    expect(screen.getAllByText(/رابط موقع الشقة مطلوب/).length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { name: 'بيانات الشقة', level: 2 })).toBeInTheDocument();
    expect(createApartment).not.toHaveBeenCalled();
  });
});

describe('Onboarding full flow', () => {
  it('saves apartment and payment, auto-advances on WhatsApp connect, and activates from review', async () => {
    const { repositories, createApartment, updateSettings, activate } = stubRepositories({
      // Server normalizes the alert phone to international format on save.
      updateSettingsResult: makeSettings({ alertPhone: '966551234567' }),
      requestQrResult: makeConnection({
        status: 'connected',
        phoneNumber: '+966500000001',
        qrStatus: 'connected',
      }),
    });
    const { onActivated } = renderOnboarding(repositories, makeStatus());

    await screen.findByRole('heading', { name: 'بيانات الشقة', level: 2 });
    fireEvent.change(screen.getByLabelText(/اسم الشقة/), {
      target: { value: 'شقة الياسمين' },
    });
    fireEvent.change(screen.getByLabelText(/سعر الليلة/), { target: { value: '420' } });
    fireEvent.change(screen.getByLabelText(/رابط موقع الشقة/), {
      target: { value: 'https://maps.google.com/?q=yasmin' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'التالي' }));

    expect(
      await screen.findByRole('heading', { name: 'الدفع والتنبيهات', level: 2 }),
    ).toBeInTheDocument();
    expect(createApartment).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');

    // Required transfer identity blocks advancing.
    fireEvent.click(screen.getByRole('button', { name: 'التالي' }));
    expect(await screen.findAllByText(/اسم البنك مطلوب/)).not.toHaveLength(0);
    expect(screen.getAllByText(/رقم الآيبان مطلوب/).length).toBeGreaterThan(0);
    expect(updateSettings).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/اسم البنك/), {
      target: { value: 'بنك تجريبي' },
    });
    fireEvent.change(screen.getByLabelText(/اسم صاحب الحساب البنكي/), {
      target: { value: 'منشأة الاختبار' },
    });
    fireEvent.change(screen.getByLabelText(/رقم الآيبان/), {
      target: { value: 'SA00 0000 0000 0000 0000 0000' },
    });
    fireEvent.change(screen.getByLabelText(/رقم جوال التنبيهات/), {
      target: { value: '0551234567' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'التالي' }));

    expect(
      await screen.findByRole('heading', { name: 'ربط واتساب', level: 2 }),
    ).toBeInTheDocument();
    expect(updateSettings).toHaveBeenCalledTimes(1);
    expect(updateSettings.mock.calls[0]?.[0]).toMatchObject({
      bankName: 'بنك تجريبي',
      iban: 'SA0000000000000000000000',
      alertPhone: '0551234567',
      checkInTime: '15:00',
      checkOutTime: '12:00',
    });
    expect(screen.getByRole('button', { name: 'التالي' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'إنشاء رمز QR' }));

    // Connected transition auto-advances to review.
    expect(
      await screen.findByRole('heading', { name: 'المراجعة والتفعيل', level: 2 }),
    ).toBeInTheDocument();
    expect(screen.getByText('شقة الياسمين')).toBeInTheDocument();
    expect(screen.getByText('SA0000000000000000000000')).toBeInTheDocument();
    expect(screen.getByText('+966500000001')).toBeInTheDocument();
    // Review shows the server-normalized alert phone, not the typed local form.
    expect(screen.getByText('966551234567')).toBeInTheDocument();
    expect(screen.queryByText('0551234567')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'تفعيل المنشأة وفتح اللوحة' }));
    await waitFor(() => expect(onActivated).toHaveBeenCalledTimes(1));
    expect(activate).toHaveBeenCalledTimes(1);
    expect(vi.mocked(onActivated).mock.calls[0]?.[0]).toMatchObject({ completed: true });
  });

  it('shows the pairing QR while waiting for the WhatsApp link', async () => {
    const status = makeStatus({
      steps: {
        apartment: { done: true, apartmentCount: 1 },
        payment: { done: true, missing: [] },
        whatsapp: { done: false, status: 'disconnected' },
      },
    });
    const { repositories, requestQr } = stubRepositories({
      apartments: [makeApartment()],
      status,
    });
    renderOnboarding(repositories, status);

    expect(
      await screen.findByRole('heading', { name: 'ربط واتساب', level: 2 }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء رمز QR' }));

    expect(await screen.findByTestId('pairing-qr')).toBeInTheDocument();
    expect(requestQr).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'التالي' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'تحديث رمز QR' })).toBeInTheDocument();
  });

  it('links from the same phone with a pairing code', async () => {
    const status = makeStatus({
      steps: {
        apartment: { done: true, apartmentCount: 1 },
        payment: { done: true, missing: [] },
        whatsapp: { done: false, status: 'disconnected' },
      },
    });
    const { repositories, requestPairingCode } = stubRepositories({
      apartments: [makeApartment()],
      status,
    });
    renderOnboarding(repositories, status);

    expect(
      await screen.findByRole('heading', { name: 'ربط واتساب', level: 2 }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'الربط من نفس الجوال' }));
    fireEvent.change(screen.getByLabelText(/رقم واتساب المنشأة/), {
      target: { value: '0500000001' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء رمز الربط' }));

    expect(await screen.findByTestId('onboarding-pairing-code')).toHaveTextContent(
      'ABCD-2345',
    );
    expect(requestPairingCode).toHaveBeenCalledWith('0500000001');
    expect(screen.getByText(/الربط برقم الهاتف/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'التالي' })).toBeDisabled();
  });
});

describe('Onboarding resumable entry and review', () => {
  it('starts at the first incomplete step with saved values prefilled', async () => {
    const status = makeStatus({
      steps: {
        apartment: { done: true, apartmentCount: 1 },
        payment: { done: false, missing: ['iban', 'alert_phone'] },
        whatsapp: { done: true, status: 'connected' },
      },
    });
    const { repositories } = stubRepositories({
      apartments: [makeApartment()],
      settings: makeSettings({ bankName: 'بنك تجريبي', accountName: 'منشأة الاختبار' }),
      status,
      connection: makeConnection({ status: 'connected', qrStatus: 'connected' }),
    });
    renderOnboarding(repositories, status);

    expect(
      await screen.findByRole('heading', { name: 'الدفع والتنبيهات', level: 2 }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/اسم البنك/)).toHaveValue('بنك تجريبي');
    expect(screen.getByLabelText(/اسم صاحب الحساب البنكي/)).toHaveValue('منشأة الاختبار');
    const stepper = screen.getByRole('navigation', { name: 'خطوات إعداد المنشأة' });
    expect(within(stepper).getAllByText(/مكتملة/)).toHaveLength(2);
    expect(
      within(stepper).getByText('الدفع والتنبيهات').closest('li'),
    ).toHaveAttribute('aria-current', 'step');

    // Back preserves the entered data.
    fireEvent.click(screen.getByRole('button', { name: 'السابق' }));
    expect(
      await screen.findByRole('heading', { name: 'بيانات الشقة', level: 2 }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/اسم الشقة/)).toHaveValue('شقة الياسمين');
  });

  it('review edit links jump back to their step', async () => {
    const { repositories, updateApartment } = stubRepositories({
      apartments: [makeApartment()],
      settings: makeSettings({
        bankName: 'بنك تجريبي',
        accountName: 'منشأة الاختبار',
        iban: 'SA0000000000000000000000',
        alertPhone: '0551234567',
        alertPhoneConfigured: true,
      }),
      status: ALL_DONE_STATUS,
      connection: makeConnection({
        status: 'connected',
        phoneNumber: '+966500000001',
        qrStatus: 'connected',
      }),
    });
    renderOnboarding(repositories, ALL_DONE_STATUS);

    expect(
      await screen.findByRole('heading', { name: 'المراجعة والتفعيل', level: 2 }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'تعديل الشقة' }));
    expect(
      await screen.findByRole('heading', { name: 'بيانات الشقة', level: 2 }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/اسم الشقة/)).toHaveValue('شقة الياسمين');

    fireEvent.click(screen.getByRole('button', { name: 'التالي' }));
    expect(
      await screen.findByRole('heading', { name: 'الدفع والتنبيهات', level: 2 }),
    ).toBeInTheDocument();
    expect(updateApartment).toHaveBeenCalledTimes(1);
  });

  it('jumps to the relevant step when activation returns 409 missing codes', async () => {
    const { repositories } = stubRepositories({
      apartments: [makeApartment()],
      settings: makeSettings({
        bankName: 'بنك تجريبي',
        accountName: 'منشأة الاختبار',
        iban: 'SA0000000000000000000000',
        alertPhone: '0551234567',
        alertPhoneConfigured: true,
      }),
      status: ALL_DONE_STATUS,
      connection: makeConnection({ status: 'connected', qrStatus: 'connected' }),
      activateError: new OnboardingIncompleteError(['iban', 'whatsapp']),
    });
    const { onActivated } = renderOnboarding(repositories, ALL_DONE_STATUS);

    await screen.findByRole('heading', { name: 'المراجعة والتفعيل', level: 2 });
    fireEvent.click(screen.getByRole('button', { name: 'تفعيل المنشأة وفتح اللوحة' }));

    expect(
      await screen.findByRole('heading', { name: 'الدفع والتنبيهات', level: 2 }),
    ).toBeInTheDocument();
    expect(screen.getByText(/لسّا ناقص: رقم الآيبان، ربط واتساب/)).toBeInTheDocument();
    expect(onActivated).not.toHaveBeenCalled();
  });
});

describe('Onboarding gate in App', () => {
  const incompleteBody = {
    completed: false,
    completedAt: null,
    skipped: false,
    skippedAt: null,
    canActivate: false,
    steps: {
      apartment: { done: false, apartmentCount: 0 },
      payment: { done: false, missing: ['bank_name', 'account_name', 'iban', 'alert_phone'] },
      whatsapp: { done: false, status: 'disconnected' },
    },
  };

  it('keeps the owner in onboarding instead of the dashboard', async () => {
    installAuthApiMock({
      overrides: { 'GET /api/onboarding': { body: incompleteBody } },
    });
    seedAuthSession();
    render(<App />);

    expect(
      await screen.findByRole('heading', { name: 'إعداد المنشأة', level: 1 }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'اليوم', level: 1 })).not.toBeInTheDocument();
  });

  it('shows reception a waiting screen with logout', async () => {
    installAuthApiMock({
      roles: { [TEST_ORG_A.id]: 'reception' },
      overrides: { 'GET /api/onboarding': { body: incompleteBody } },
    });
    seedAuthSession(TEST_AUTH_TOKEN, 'reception');
    render(<App />);

    expect(
      await screen.findByRole('heading', { name: 'إعداد المنشأة غير مكتمل', level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'تسجيل الخروج' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'اليوم', level: 1 })).not.toBeInTheDocument();
  });

  it('enters the dashboard after activation without a reload', async () => {
    installAuthApiMock({
      overrides: {
        'GET /api/onboarding': {
          body: {
            completed: false,
            completedAt: null,
            canActivate: true,
            steps: {
              apartment: { done: true, apartmentCount: 2 },
              payment: { done: true, missing: [] },
              whatsapp: { done: true, status: 'connected' },
            },
          },
        },
      },
    });
    seedAuthSession();
    render(<App />);

    const activateButton = await screen.findByRole('button', {
      name: 'تفعيل المنشأة وفتح اللوحة',
    });
    fireEvent.click(activateButton);

    expect(await screen.findByRole('heading', { name: 'اليوم', level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'أكمل التسجيل' })).not.toBeInTheDocument();
  });

  it('owner skip enters the dashboard under the persistent incomplete card', async () => {
    installAuthApiMock({
      overrides: {
        'GET /api/onboarding': { body: incompleteBody },
        'POST /api/onboarding/skip': {
          body: { ...incompleteBody, skipped: true, skippedAt: '2026-12-31T09:00:00.000Z' },
        },
      },
    });
    seedAuthSession();
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: 'تخطي الآن' }));

    expect(await screen.findByRole('heading', { name: 'اليوم', level: 1 })).toBeInTheDocument();
    const card = screen.getByRole('status', { name: 'إكمال تسجيل المنشأة' });
    for (const label of ['الشقة', 'بيانات الدفع', 'رقم جوال التنبيهات', 'ربط واتساب']) {
      expect(within(card).getByText(label)).toBeInTheDocument();
    }
    expect(within(card).getByText(/البوت لا يستقبل الحجوزات حالياً/)).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'أكمل التسجيل' })).toBeInTheDocument();
  });

  it('skipped owner resumes at the first missing step from the card', async () => {
    const skippedBody = {
      completed: false,
      completedAt: null,
      skipped: true,
      skippedAt: '2026-12-31T09:00:00.000Z',
      canActivate: false,
      steps: {
        apartment: { done: true, apartmentCount: 1 },
        payment: { done: false, missing: ['iban', 'alert_phone'] },
        whatsapp: { done: true, status: 'connected' },
      },
    };
    installAuthApiMock({
      overrides: { 'GET /api/onboarding': { body: skippedBody } },
    });
    seedAuthSession();
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'اليوم', level: 1 })).toBeInTheDocument();
    const card = screen.getByRole('status', { name: 'إكمال تسجيل المنشأة' });
    expect(within(card).getByText('بيانات الدفع')).toBeInTheDocument();
    expect(within(card).getByText('رقم جوال التنبيهات')).toBeInTheDocument();
    expect(within(card).queryByText('الشقة')).not.toBeInTheDocument();
    expect(within(card).queryByText('ربط واتساب')).not.toBeInTheDocument();
    expect(within(card).getByText(/البوت لا يستقبل الحجوزات حالياً/)).toBeInTheDocument();

    fireEvent.click(within(card).getByRole('button', { name: 'أكمل التسجيل' }));

    expect(
      await screen.findByRole('heading', { name: 'الدفع والتنبيهات', level: 2 }),
    ).toBeInTheDocument();
  });

  it('skipped reception enters with a generic notice and no payment details', async () => {
    installAuthApiMock({
      roles: { [TEST_ORG_A.id]: 'reception' },
      overrides: {
        'GET /api/onboarding': {
          body: { ...incompleteBody, skipped: true, skippedAt: '2026-12-31T09:00:00.000Z' },
        },
      },
    });
    seedAuthSession(TEST_AUTH_TOKEN, 'reception');
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'اليوم', level: 1 })).toBeInTheDocument();
    const card = screen.getByRole('status', { name: 'إعداد المنشأة غير مكتمل' });
    expect(within(card).getByText(/تواصل مع صاحب الحساب/)).toBeInTheDocument();
    expect(within(card).getByText(/البوت لا يستقبل الحجوزات حالياً/)).toBeInTheDocument();
    expect(within(card).queryByText(/بيانات الدفع|الآيبان|رقم جوال التنبيهات|ربط واتساب/)).not.toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: 'أكمل التسجيل' })).not.toBeInTheDocument();
  });
});

describe('Onboarding skip', () => {
  const stepCases: Array<{ heading: string; status: OnboardingStatus }> = [
    { heading: 'بيانات الشقة', status: makeStatus() },
    {
      heading: 'الدفع والتنبيهات',
      status: makeStatus({
        steps: {
          apartment: { done: true, apartmentCount: 1 },
          payment: { done: false, missing: ['iban', 'alert_phone'] },
          whatsapp: { done: false, status: 'disconnected' },
        },
      }),
    },
    {
      heading: 'ربط واتساب',
      status: makeStatus({
        steps: {
          apartment: { done: true, apartmentCount: 1 },
          payment: { done: true, missing: [] },
          whatsapp: { done: false, status: 'disconnected' },
        },
      }),
    },
    { heading: 'المراجعة والتفعيل', status: ALL_DONE_STATUS },
  ];

  it.each(stepCases)('offers a secondary skip on the $heading step', async ({ heading, status }) => {
    const { repositories, skip, createApartment, updateApartment, updateSettings } =
      stubRepositories({
        apartments: [makeApartment()],
        settings: makeSettings({ bankName: 'بنك تجريبي' }),
        status,
        connection: makeConnection({ status: 'connected', qrStatus: 'connected' }),
      });
    const { onSkipped } = renderOnboarding(repositories, status, vi.fn(), vi.fn());

    expect(await screen.findByRole('heading', { name: heading, level: 2 })).toBeInTheDocument();
    const skipButton = screen.getByRole('button', { name: 'تخطي الآن' });
    expect(skipButton).toHaveAttribute('data-variant', 'secondary');

    fireEvent.click(skipButton);

    await waitFor(() => expect(onSkipped).toHaveBeenCalledTimes(1));
    expect(skip).toHaveBeenCalledTimes(1);
    expect(vi.mocked(onSkipped).mock.calls[0]?.[0]).toMatchObject({
      completed: false,
      skipped: true,
    });
    // Skipping preserves saved data: it writes and deletes nothing.
    expect(createApartment).not.toHaveBeenCalled();
    expect(updateApartment).not.toHaveBeenCalled();
    expect(updateSettings).not.toHaveBeenCalled();
  });

  it('stays in onboarding and shows the error when skip fails', async () => {
    const { repositories } = stubRepositories({ skipError: new Error('network down') });
    const { onSkipped } = renderOnboarding(repositories, makeStatus(), vi.fn(), vi.fn());

    await screen.findByRole('heading', { name: 'بيانات الشقة', level: 2 });
    fireEvent.click(screen.getByRole('button', { name: 'تخطي الآن' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(onSkipped).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'بيانات الشقة', level: 2 })).toBeInTheDocument();
  });
});

describe('Onboarding waiting screen', () => {
  it('offers logout as the only action', () => {
    const onLogout = vi.fn();
    render(<OnboardingWaitingScreen onLogout={onLogout} />);
    fireEvent.click(screen.getByRole('button', { name: 'تسجيل الخروج' }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });
});

describe('Onboarding WhatsApp linking errors (STAY-02/04)', () => {
  const whatsappStepStatus = () =>
    makeStatus({
      steps: {
        apartment: { done: true, apartmentCount: 1 },
        payment: { done: true, missing: [] },
        whatsapp: { done: false, status: 'disconnected' },
      },
    });

  it('shows the explicit phone mismatch reason', async () => {
    const { repositories } = stubRepositories({
      connection: makeConnection({ status: 'disconnected', linkError: 'phone_mismatch' }),
    });
    renderOnboarding(repositories, whatsappStepStatus());
    const alert = await screen.findByTestId('onboarding-phone-mismatch');
    expect(alert).toHaveTextContent(
      'رقم الربط مختلف عن رقم المنشأة المسجل. استخدم رقم المنشأة نفسه أو حدّثه عبر رمز الاقتران.',
    );
  });

  it('times out a stuck linking attempt after 120s and retries', async () => {
    vi.useFakeTimers();
    try {
      const { repositories } = stubRepositories({
        connection: makeConnection({ status: 'connecting', qrStatus: 'waiting' }),
      });
      renderOnboarding(repositories, whatsappStepStatus());
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(screen.queryByTestId('onboarding-linking-timeout')).not.toBeInTheDocument();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(119_999);
      });
      expect(screen.queryByTestId('onboarding-linking-timeout')).not.toBeInTheDocument();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
      });
      const alert = screen.getByTestId('onboarding-linking-timeout');
      expect(alert).toHaveTextContent(/120/);
      fireEvent.click(within(alert).getByRole('button', { name: 'إعادة المحاولة' }));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(screen.queryByTestId('onboarding-linking-timeout')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});

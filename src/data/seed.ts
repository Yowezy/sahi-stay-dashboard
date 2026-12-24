import { createDefaultBotMessages } from './botMessages';
import { addDays, nightsBetween } from './time';
import type {
  Apartment,
  Booking,
  BookingSource,
  BookingStatus,
  BotMessage,
  Coordinator,
  StaySettings,
  Subscription,
  WhatsAppConnection,
} from './types';

export const DEMO_STAY_ID = 'stay-sahi-riyadh';
export const SCHEMA_VERSION = 1;
export const MOCK_PAYMENT_PROOF_URL = '/proofs/mock-transfer.svg';

const APARTMENT_SEEDS: Array<
  Omit<
    Apartment,
    | 'stayId'
    | 'createdAt'
    | 'locationUrl'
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
  > & { locationQuery: string }
> = [
  {
    id: 'apt-yasmin',
    name: 'شقة الياسمين',
    city: 'الرياض',
    district: 'حي الياسمين',
    locationQuery: 'شقة الياسمين حي الياسمين الرياض',
    pricePerNightSar: 420,
    maxGuests: 4,
    bedrooms: 2,
    bathrooms: 2,
    notes: 'طابق ثاني، مواقف خاصة، قريبة من طريق أنس بن مالك.',
  },
  {
    id: 'apt-narjis',
    name: 'استوديو النرجس',
    city: 'الرياض',
    district: 'حي النرجس',
    locationQuery: 'استوديو النرجس حي النرجس الرياض',
    pricePerNightSar: 260,
    maxGuests: 2,
    bedrooms: 1,
    bathrooms: 1,
    notes: 'مدخل مستقل، مناسبة للإقامات القصيرة.',
  },
  {
    id: 'apt-malqa',
    name: 'شقة الملقا الفاخرة',
    city: 'الرياض',
    district: 'حي الملقا',
    locationQuery: 'شقة الملقا الفاخرة حي الملقا الرياض',
    pricePerNightSar: 650,
    maxGuests: 6,
    bedrooms: 3,
    bathrooms: 3,
    notes: 'جلسة خارجية ودخول ذكي.',
  },
  {
    id: 'apt-hittin',
    name: 'شقة حطين',
    city: 'الرياض',
    district: 'حي حطين',
    locationQuery: 'شقة حطين حي حطين الرياض',
    pricePerNightSar: 520,
    maxGuests: 4,
    bedrooms: 2,
    bathrooms: 2,
    notes: 'قريبة من بوليفارد حطين.',
  },
  {
    id: 'apt-olaya',
    name: 'شقة العليا',
    city: 'الرياض',
    district: 'حي العليا',
    locationQuery: 'شقة العليا حي العليا الرياض',
    pricePerNightSar: 380,
    maxGuests: 3,
    bedrooms: 2,
    bathrooms: 1,
    notes: 'قريبة من طريق الملك فهد.',
  },
];

const COORDINATOR_SEEDS: Array<
  Omit<Coordinator, 'stayId' | 'createdAt'>
> = [
  {
    id: 'coord-sara',
    name: 'سارة الحربي',
    phone: '0551112233',
    role: 'منسقة الحجوزات',
    apartmentIds: ['apt-yasmin', 'apt-narjis', 'apt-olaya'],
    notes: 'مسؤولة عن تأكيد التحويلات وتنسيق الوصول.',
  },
  {
    id: 'coord-abdullah',
    name: 'عبدالله القحطاني',
    phone: '0554445566',
    role: 'مشرف الشقق',
    apartmentIds: ['apt-malqa', 'apt-hittin', 'apt-yasmin'],
    notes: 'متابعة تجهيز الشقق والصيانة.',
  },
  {
    id: 'coord-noura',
    name: 'نورة العتيبي',
    phone: '0557778899',
    role: 'منسقة واتساب',
    apartmentIds: [],
    notes: 'تستقبل تحويلات البوت عند الحاجة.',
  },
];

const REFERENCE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function seedReference(index: number): string {
  let value = 610000 + index * 7919;
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code = REFERENCE_ALPHABET[value % REFERENCE_ALPHABET.length] + code;
    value = Math.floor(value / REFERENCE_ALPHABET.length);
  }
  return `SS-${code}`;
}

interface BookingSeed {
  guestName: string;
  guestPhone: string;
  apartmentId: string;
  checkInOffset: number;
  checkOutOffset: number;
  status: BookingStatus;
  source: BookingSource;
  coordinatorId: string | null;
  notes?: string;
  withProof?: boolean;
}

const BOOKING_SEEDS: BookingSeed[] = [
  {
    guestName: 'خالد الشمري',
    guestPhone: '0551001001',
    apartmentId: 'apt-yasmin',
    checkInOffset: 0,
    checkOutOffset: 2,
    status: 'awaiting-payment',
    source: 'whatsapp',
    coordinatorId: 'coord-sara',
    notes: 'وصول مسائي — بانتظار تأكيد التحويل.',
    withProof: true,
  },
  {
    guestName: 'منى العبدالله',
    guestPhone: '0552002002',
    apartmentId: 'apt-narjis',
    checkInOffset: -2,
    checkOutOffset: 0,
    status: 'confirmed',
    source: 'manual',
    coordinatorId: 'coord-sara',
  },
  {
    guestName: 'فهد الدوسري',
    guestPhone: '0553003003',
    apartmentId: 'apt-malqa',
    checkInOffset: -1,
    checkOutOffset: 1,
    status: 'confirmed',
    source: 'whatsapp',
    coordinatorId: 'coord-abdullah',
  },
  {
    guestName: 'ريم السبيعي',
    guestPhone: '0554004004',
    apartmentId: 'apt-hittin',
    checkInOffset: -1,
    checkOutOffset: 2,
    status: 'confirmed',
    source: 'whatsapp',
    coordinatorId: 'coord-abdullah',
  },
  {
    guestName: 'تركي المطيري',
    guestPhone: '0555005005',
    apartmentId: 'apt-olaya',
    checkInOffset: 1,
    checkOutOffset: 3,
    status: 'confirmed',
    source: 'whatsapp',
    coordinatorId: 'coord-sara',
  },
  {
    guestName: 'هند الزهراني',
    guestPhone: '0556006006',
    apartmentId: 'apt-yasmin',
    checkInOffset: 3,
    checkOutOffset: 5,
    status: 'awaiting-payment',
    source: 'whatsapp',
    coordinatorId: 'coord-sara',
    withProof: true,
  },
  {
    guestName: 'بدر العنزي',
    guestPhone: '0557007007',
    apartmentId: 'apt-malqa',
    checkInOffset: -10,
    checkOutOffset: -7,
    status: 'confirmed',
    source: 'manual',
    coordinatorId: 'coord-abdullah',
  },
  {
    guestName: 'لطيفة الغامدي',
    guestPhone: '0558008008',
    apartmentId: 'apt-narjis',
    checkInOffset: 2,
    checkOutOffset: 4,
    status: 'cancelled',
    source: 'whatsapp',
    coordinatorId: 'coord-sara',
  },
  {
    guestName: 'ماجد الحارثي',
    guestPhone: '0559009009',
    apartmentId: 'apt-olaya',
    checkInOffset: 0,
    checkOutOffset: 1,
    status: 'confirmed',
    source: 'manual',
    coordinatorId: 'coord-sara',
  },
  {
    guestName: 'سلطان القحطاني',
    guestPhone: '0560110110',
    apartmentId: 'apt-hittin',
    checkInOffset: 8,
    checkOutOffset: 10,
    status: 'awaiting-payment',
    source: 'whatsapp',
    coordinatorId: 'coord-abdullah',
    withProof: true,
  },
];

function buildApartments(today: string): Apartment[] {
  const created = `${addDays(today, -30)}T08:00:00.000Z`;
  return APARTMENT_SEEDS.map((seed) => ({
    id: seed.id,
    stayId: DEMO_STAY_ID,
    name: seed.name,
    city: seed.city,
    district: seed.district,
    locationUrl: `https://maps.google.com/?q=${encodeURIComponent(seed.locationQuery)}`,
    pricePerNightSar: seed.pricePerNightSar,
    maxGuests: seed.maxGuests,
    bedrooms: seed.bedrooms,
    bathrooms: seed.bathrooms,
    notes: seed.notes,
    latitude: null,
    longitude: null,
    blockedDates: [],
    unitNumber: '',
    buildingOrFloor: '',
    entryMethod: '',
    accessCode: '',
    parkingInstructions: '',
    wifiNetworkName: '',
    wifiPassword: '',
    additionalEntryInstructions: '',
    createdAt: created,
  }));
}

function buildCoordinators(today: string): Coordinator[] {
  const created = `${addDays(today, -30)}T08:00:00.000Z`;
  return COORDINATOR_SEEDS.map((seed) => ({
    ...seed,
    apartmentIds: [...seed.apartmentIds],
    stayId: DEMO_STAY_ID,
    createdAt: created,
  }));
}

function buildBookings(
  today: string,
  apartments: Apartment[],
  coordinators: Coordinator[],
): Booking[] {
  return BOOKING_SEEDS.map((seed, index) => {
    const apartment = apartments.find((item) => item.id === seed.apartmentId)!;
    const coordinator = coordinators.find((item) => item.id === seed.coordinatorId) ?? null;
    const checkIn = addDays(today, seed.checkInOffset);
    const checkOut = addDays(today, seed.checkOutOffset);
    const nights = nightsBetween(checkIn, checkOut);
    const createdAt = `${addDays(checkIn, -1)}T08:00:00.000Z`;
    const paymentStatus =
      seed.status === 'confirmed'
        ? 'paid'
        : seed.withProof
          ? 'claimed'
          : 'unpaid';
    const holdExpiresAt =
      seed.status === 'awaiting-payment'
        ? new Date(Date.parse(`${addDays(today, 0)}T00:00:00.000Z`) + 14 * 3_600_000).toISOString()
        : null;
    return {
      id: `booking-seed-${index + 1}`,
      stayId: DEMO_STAY_ID,
      reference: seedReference(index),
      guestName: seed.guestName,
      guestPhone: seed.guestPhone,
      apartmentId: apartment.id,
      apartmentName: apartment.name,
      checkIn,
      checkOut,
      nights,
      totalSar: nights * apartment.pricePerNightSar,
      status: seed.status,
      paymentStatus,
      holdExpiresAt,
      confirmationDelivery:
        seed.status === 'confirmed' || seed.status === 'cancelled' ? 'sent' : null,
      paymentProofUrl: seed.withProof ? MOCK_PAYMENT_PROOF_URL : null,
      paymentClaimedAt: seed.withProof ? createdAt : null,
      paymentProofExpiresAt: null,
      paymentProofKind: seed.withProof ? 'image' : null,
      paymentProofMimeType: seed.withProof ? 'image/png' : null,
      paymentProofReceivedAt: seed.withProof ? createdAt : null,
      source: seed.source,
      coordinatorId: coordinator?.id ?? null,
      coordinatorName: coordinator?.name ?? '',
      notes: seed.notes ?? '',
      createdAt,
      updatedAt: createdAt,
    };
  });
}

function buildSettings(): StaySettings {
  return {
    stayId: DEMO_STAY_ID,
    stayName: 'صاحي للشقق',
    city: 'الرياض',
    description:
      'شقق مفروشة بضيافة سعودية في أحياء الرياض الرئيسية، حجز مباشر عبر واتساب وتأكيد فوري من المنسق.',
    ownerPhone: '+966 55 123 4567',
    ownerAlertNumber: '+966 55 123 4567',
    alertPhone: '+966 55 123 4567',
    alertPhoneConfigured: true,
    supportPhone: '0551234567',
    checkInTime: '15:00',
    checkOutTime: '12:00',
    paymentInstructions:
      'حوّل الإجمالي على حساب صاحي للشقق البنكي، ثم أرسل صورة الإيصال في نفس محادثة واتساب. يتم تأكيد الحجز بعد مراجعة التحويل من المنسق.',
    bankName: 'بنك تجريبي',
    accountName: 'صاحي للشقق',
    iban: 'SA0000000000000000000000',
    whatsappStatus: 'connected',
    whatsappNumber: '+1 (555) 650-6238',
    staffHandoffEnabled: false,
  };
}

function buildSubscription(today: string): Subscription {
  return {
    stayId: DEMO_STAY_ID,
    planName: 'اشتراك Stay',
    monthlyPriceSar: null,
    lockedMonths: null,
    upfrontMonths: null,
    upfrontTotalSar: null,
    setupFeeWaived: null,
    status: 'active',
    trialEndsAt: null,
    priceLockedUntil: null,
    startedAt: today,
  };
}

function buildWhatsApp(settings: StaySettings, today: string): WhatsAppConnection {
  return {
    status: settings.whatsappStatus,
    phoneNumber: settings.whatsappNumber,
    connectedAt: `${addDays(today, -10)}T08:00:00.000Z`,
    pairingCode: null,
    qrPayload: null,
    qrStatus: 'connected',
  };
}

export interface SeedData {
  apartments: Apartment[];
  coordinators: Coordinator[];
  bookings: Booking[];
  settings: StaySettings;
  subscription: Subscription;
  botMessages: BotMessage[];
  whatsapp: WhatsAppConnection;
}

/** Builds the labelled demo stay dataset anchored to the given Riyadh date. */
export function createSeedData(today: string): SeedData {
  const apartments = buildApartments(today);
  // Blocked demo nights for the studio and Hittin apartment (check-in dates).
  apartments.find((item) => item.id === 'apt-narjis')!.blockedDates = [
    addDays(today, 4),
    addDays(today, 5),
  ];
  apartments.find((item) => item.id === 'apt-hittin')!.blockedDates = [addDays(today, 7)];
  const coordinators = buildCoordinators(today);
  const bookings = buildBookings(today, apartments, coordinators);
  const settings = buildSettings();
  return {
    apartments,
    coordinators,
    bookings,
    settings,
    subscription: buildSubscription(today),
    botMessages: createDefaultBotMessages(),
    whatsapp: buildWhatsApp(settings, today),
  };
}

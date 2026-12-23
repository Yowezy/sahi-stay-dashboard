import type { Apartment, ApartmentInput } from '../../data/types';
import { formatSar } from '../../shared/format';
import { containsLink, isValidCoordinatePair, isValidLocationUrl } from '../../shared/validation';

export const APARTMENT_ENTRY_LIMITS = {
  unitNumber: 30,
  buildingOrFloor: 120,
  entryMethod: 500,
  accessCode: 100,
  parkingInstructions: 500,
  wifiNetworkName: 100,
  wifiPassword: 100,
  additionalEntryInstructions: 1000,
} as const;

const ENTRY_FIELD_ERRORS: Array<{
  key: keyof typeof APARTMENT_ENTRY_LIMITS;
  label: string;
}> = [
  { key: 'unitNumber', label: 'رقم الوحدة' },
  { key: 'buildingOrFloor', label: 'المبنى أو الدور' },
  { key: 'entryMethod', label: 'طريقة الدخول' },
  { key: 'accessCode', label: 'رمز الدخول' },
  { key: 'parkingInstructions', label: 'الموقف' },
  { key: 'wifiNetworkName', label: 'اسم شبكة الواي فاي' },
  { key: 'wifiPassword', label: 'كلمة مرور الواي فاي' },
  { key: 'additionalEntryInstructions', label: 'تعليمات إضافية' },
];

export interface ApartmentFormDraft {
  name: string;
  city: string;
  district: string;
  locationUrl: string;
  latitude: string;
  longitude: string;
  pricePerNightSar: string;
  maxGuests: string;
  bedrooms: string;
  bathrooms: string;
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

export type ApartmentErrors = Partial<Record<keyof ApartmentFormDraft | 'form', string>>;

export function createApartmentDraft(apartment?: Apartment | null): ApartmentFormDraft {
  return {
    name: apartment?.name ?? '',
    city: apartment?.city ?? 'الرياض',
    district: apartment?.district ?? '',
    locationUrl: apartment?.locationUrl ?? '',
    latitude: apartment?.latitude != null ? String(apartment.latitude) : '',
    longitude: apartment?.longitude != null ? String(apartment.longitude) : '',
    pricePerNightSar: apartment ? String(apartment.pricePerNightSar) : '',
    maxGuests: apartment ? String(apartment.maxGuests) : '2',
    bedrooms: apartment ? String(apartment.bedrooms) : '1',
    bathrooms: apartment ? String(apartment.bathrooms) : '1',
    notes: apartment?.notes ?? '',
    blockedDates: apartment ? [...apartment.blockedDates] : [],
    unitNumber: apartment?.unitNumber ?? '',
    buildingOrFloor: apartment?.buildingOrFloor ?? '',
    entryMethod: apartment?.entryMethod ?? '',
    accessCode: apartment?.accessCode ?? '',
    parkingInstructions: apartment?.parkingInstructions ?? '',
    wifiNetworkName: apartment?.wifiNetworkName ?? '',
    wifiPassword: apartment?.wifiPassword ?? '',
    additionalEntryInstructions: apartment?.additionalEntryInstructions ?? '',
  };
}

function parseInteger(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function validateApartmentDraft(draft: ApartmentFormDraft): ApartmentErrors {
  const errors: ApartmentErrors = {};

  const name = draft.name.trim();
  if (!name) errors.name = 'اسم الشقة مطلوب.';
  else if (name.length < 2) errors.name = 'اسم الشقة قصير جداً.';
  else if (name.length > 120) errors.name = 'اسم الشقة طويل جداً (الحد 120 حرفاً).';

  const city = draft.city.trim();
  if (!city) errors.city = 'المدينة مطلوبة.';
  else if (city.length > 80) errors.city = 'اسم المدينة طويل جداً (الحد 80 حرفاً).';

  const district = draft.district.trim();
  if (district.length > 80) errors.district = 'اسم الحي طويل جداً (الحد 80 حرفاً).';

  const locationUrl = draft.locationUrl.trim();
  if (!locationUrl) errors.locationUrl = 'رابط موقع الشقة مطلوب.';
  else if (!isValidLocationUrl(locationUrl)) {
    errors.locationUrl = 'رابط الموقع غير صحيح. حط رابط خرائط Google يبدأ بـ https://.';
  }

  const latitudeRaw = draft.latitude.trim();
  const longitudeRaw = draft.longitude.trim();
  if (latitudeRaw || longitudeRaw) {
    if (!latitudeRaw) errors.latitude = 'خط العرض مطلوب مع خط الطول.';
    if (!longitudeRaw) errors.longitude = 'خط الطول مطلوب مع خط العرض.';
    if (latitudeRaw) {
      const latitude = Number(latitudeRaw);
      if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
        errors.latitude = 'خط العرض يجب أن يكون رقماً بين -90 و90.';
      }
    }
    if (longitudeRaw) {
      const longitude = Number(longitudeRaw);
      if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
        errors.longitude = 'خط الطول يجب أن يكون رقماً بين -180 و180.';
      }
    }
  }

  const price = Number(draft.pricePerNightSar.trim());
  if (!draft.pricePerNightSar.trim()) errors.pricePerNightSar = 'سعر الليلة مطلوب.';
  else if (!Number.isFinite(price) || price <= 0) {
    errors.pricePerNightSar = 'سعر الليلة لازم يكون رقم أكبر من صفر.';
  } else if (price > 100_000) {
    errors.pricePerNightSar = 'سعر الليلة مرتفع جداً. تأكد من المبلغ.';
  } else if (Math.round(price * 100) !== price * 100) {
    errors.pricePerNightSar = 'سعر الليلة يقبل خانتين عشريتين كحد أقصى.';
  }

  const maxGuests = parseInteger(draft.maxGuests);
  if (maxGuests === null || maxGuests < 1 || maxGuests > 50) {
    errors.maxGuests = 'عدد الضيوف لازم يكون رقم صحيح بين 1 و50.';
  }

  const bedrooms = parseInteger(draft.bedrooms);
  if (bedrooms === null || bedrooms < 0 || bedrooms > 20) {
    errors.bedrooms = 'عدد غرف النوم لازم يكون رقم صحيح بين 0 و20.';
  }

  const bathrooms = parseInteger(draft.bathrooms);
  if (bathrooms === null || bathrooms < 0 || bathrooms > 20) {
    errors.bathrooms = 'عدد الحمامات لازم يكون رقم صحيح بين 0 و20.';
  }

  const notes = draft.notes.trim();
  if (notes.length > 500) errors.notes = 'ملاحظات الشقة طويلة جداً (الحد 500 حرف).';
  else if (containsLink(notes)) errors.notes = 'حط رابط الموقع في حقل رابط الموقع بدل الملاحظات.';

  for (const { key, label } of ENTRY_FIELD_ERRORS) {
    const max = APARTMENT_ENTRY_LIMITS[key];
    if (draft[key].trim().length > max) {
      errors[key] = `قيمة «${label}» طويلة جداً (الحد ${max} حرفاً).`;
    }
  }

  return errors;
}

export function apartmentErrorList(errors: ApartmentErrors): string[] {
  const order: Array<keyof ApartmentErrors> = [
    'name',
    'city',
    'district',
    'locationUrl',
    'latitude',
    'longitude',
    'pricePerNightSar',
    'maxGuests',
    'bedrooms',
    'bathrooms',
    'notes',
    'unitNumber',
    'buildingOrFloor',
    'entryMethod',
    'accessCode',
    'parkingInstructions',
    'wifiNetworkName',
    'wifiPassword',
    'additionalEntryInstructions',
    'form',
  ];
  const messages: string[] = [];
  const seen = new Set<string>();
  for (const key of order) {
    const message = errors[key];
    if (message && !seen.has(message)) {
      seen.add(message);
      messages.push(message);
    }
  }
  return messages;
}

export function draftCoordinates(draft: Pick<ApartmentFormDraft, 'latitude' | 'longitude'>): {
  latitude: number | null;
  longitude: number | null;
} {
  const latitudeRaw = draft.latitude.trim();
  const longitudeRaw = draft.longitude.trim();
  if (!latitudeRaw || !longitudeRaw) return { latitude: null, longitude: null };
  const latitude = Number(latitudeRaw);
  const longitude = Number(longitudeRaw);
  return isValidCoordinatePair(latitude, longitude)
    ? { latitude, longitude }
    : { latitude: null, longitude: null };
}

export function toApartmentInput(draft: ApartmentFormDraft): ApartmentInput {
  const coordinates = draftCoordinates(draft);
  return {
    name: draft.name.trim(),
    city: draft.city.trim(),
    district: draft.district.trim(),
    locationUrl: draft.locationUrl.trim(),
    latitude: coordinates.latitude,
    longitude: coordinates.longitude,
    pricePerNightSar: Number(draft.pricePerNightSar.trim()),
    maxGuests: Number(draft.maxGuests.trim()),
    bedrooms: Number(draft.bedrooms.trim()),
    bathrooms: Number(draft.bathrooms.trim()),
    notes: draft.notes.trim(),
    blockedDates: [...new Set(draft.blockedDates)].sort(),
    unitNumber: draft.unitNumber.trim(),
    buildingOrFloor: draft.buildingOrFloor.trim(),
    entryMethod: draft.entryMethod.trim(),
    accessCode: draft.accessCode.trim(),
    parkingInstructions: draft.parkingInstructions.trim(),
    wifiNetworkName: draft.wifiNetworkName.trim(),
    wifiPassword: draft.wifiPassword.trim(),
    additionalEntryInstructions: draft.additionalEntryInstructions.trim(),
  };
}

export function apartmentPriceHint(price: string): string {
  const value = Number(price);
  if (!Number.isFinite(value) || value <= 0) return 'أدخل سعر الليلة بالريال السعودي.';
  return `سعر الليلة ${formatSar(value)}.`;
}

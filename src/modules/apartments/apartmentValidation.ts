import type { Apartment, ApartmentInput } from '../../data/types';
import { formatSar } from '../../shared/format';
import { containsLink, isValidLocationUrl } from '../../shared/validation';

export interface ApartmentFormDraft {
  name: string;
  city: string;
  district: string;
  locationUrl: string;
  pricePerNightSar: string;
  maxGuests: string;
  bedrooms: string;
  bathrooms: string;
  notes: string;
  blockedDates: string[];
}

export type ApartmentErrors = Partial<Record<keyof ApartmentFormDraft | 'form', string>>;

export function createApartmentDraft(apartment?: Apartment | null): ApartmentFormDraft {
  return {
    name: apartment?.name ?? '',
    city: apartment?.city ?? 'الرياض',
    district: apartment?.district ?? '',
    locationUrl: apartment?.locationUrl ?? '',
    pricePerNightSar: apartment ? String(apartment.pricePerNightSar) : '',
    maxGuests: apartment ? String(apartment.maxGuests) : '2',
    bedrooms: apartment ? String(apartment.bedrooms) : '1',
    bathrooms: apartment ? String(apartment.bathrooms) : '1',
    notes: apartment?.notes ?? '',
    blockedDates: apartment ? [...apartment.blockedDates] : [],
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

  return errors;
}

export function apartmentErrorList(errors: ApartmentErrors): string[] {
  const order: Array<keyof ApartmentErrors> = [
    'name',
    'city',
    'district',
    'locationUrl',
    'pricePerNightSar',
    'maxGuests',
    'bedrooms',
    'bathrooms',
    'notes',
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

export function toApartmentInput(draft: ApartmentFormDraft): ApartmentInput {
  return {
    name: draft.name.trim(),
    city: draft.city.trim(),
    district: draft.district.trim(),
    locationUrl: draft.locationUrl.trim(),
    pricePerNightSar: Number(draft.pricePerNightSar.trim()),
    maxGuests: Number(draft.maxGuests.trim()),
    bedrooms: Number(draft.bedrooms.trim()),
    bathrooms: Number(draft.bathrooms.trim()),
    notes: draft.notes.trim(),
    blockedDates: [...new Set(draft.blockedDates)].sort(),
  };
}

export function apartmentPriceHint(price: string): string {
  const value = Number(price);
  if (!Number.isFinite(value) || value <= 0) return 'أدخل سعر الليلة بالريال السعودي.';
  return `سعر الليلة ${formatSar(value)}.`;
}

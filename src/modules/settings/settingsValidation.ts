import type { StaySettings, StaySettingsUpdate } from '../../data/types';
import {
  containsLink,
  isValidGoogleMapsUrl,
  isValidPhoneNumber,
  isValidTimeOfDay,
} from '../../shared/validation';

export const MAPS_URL_REQUIRED_MESSAGE = 'حط رابط خرائط Google صحيح';

export type SettingsFormDraft = StaySettingsUpdate;

export type SettingsErrors = Partial<Record<keyof SettingsFormDraft | 'form', string>>;

const MAX_NAME_LENGTH = 120;
const MAX_CITY_LENGTH = 80;
const MAX_LOCATION_LENGTH = 120;
const MAX_DESCRIPTION_LENGTH = 500;
const MAX_PAYMENT_INSTRUCTIONS_LENGTH = 500;

export function toSettingsDraft(settings: StaySettings): SettingsFormDraft {
  return {
    stayName: settings.stayName,
    city: settings.city,
    description: settings.description,
    location: settings.location,
    mapsUrl: settings.mapsUrl,
    supportPhone: settings.supportPhone,
    checkInTime: settings.checkInTime,
    checkOutTime: settings.checkOutTime,
    paymentInstructions: settings.paymentInstructions,
    staffHandoffEnabled: settings.staffHandoffEnabled === true,
  };
}

export function validateSettingsDraft(draft: SettingsFormDraft): SettingsErrors {
  const errors: SettingsErrors = {};

  const stayName = draft.stayName.trim();
  if (!stayName) errors.stayName = 'اسم المنشأة مطلوب.';
  else if (stayName.length < 2) errors.stayName = 'اسم المنشأة قصير جداً.';
  else if (stayName.length > MAX_NAME_LENGTH) {
    errors.stayName = `اسم المنشأة طويل جداً (الحد ${MAX_NAME_LENGTH} حرفاً).`;
  }

  const city = draft.city.trim();
  if (!city) errors.city = 'المدينة مطلوبة.';
  else if (city.length > MAX_CITY_LENGTH) {
    errors.city = `اسم المدينة طويل جداً (الحد ${MAX_CITY_LENGTH} حرفاً).`;
  }

  const location = draft.location.trim();
  if (!location) errors.location = 'الحي والموقع مطلوبان.';
  else if (location.length > MAX_LOCATION_LENGTH) {
    errors.location = `الحي والموقع طويلان جداً (الحد ${MAX_LOCATION_LENGTH} حرفاً).`;
  }

  const mapsUrl = draft.mapsUrl.trim();
  // The engine requires a valid Google Maps link so the bot can send the stay location.
  if (!mapsUrl) errors.mapsUrl = MAPS_URL_REQUIRED_MESSAGE;
  else if (!isValidGoogleMapsUrl(mapsUrl)) {
    errors.mapsUrl = 'رابط Google Maps غير صحيح. تأكد أنه رابط خرائط Google يبدأ بـ https://.';
  }

  const description = draft.description.trim();
  if (description.length > MAX_DESCRIPTION_LENGTH) {
    errors.description = `وصف المنشأة طويل جداً (الحد ${MAX_DESCRIPTION_LENGTH} حرف).`;
  } else if (containsLink(description)) {
    errors.description = 'حط رابط الموقع في حقل رابط Google Maps بدل الوصف.';
  }

  const supportPhone = draft.supportPhone.trim();
  if (supportPhone && !isValidPhoneNumber(supportPhone)) {
    errors.supportPhone = 'رقم التواصل غير صحيح. تأكد من الرقم.';
  }

  const checkInTime = draft.checkInTime.trim();
  if (!checkInTime) errors.checkInTime = 'وقت الدخول مطلوب.';
  else if (!isValidTimeOfDay(checkInTime)) {
    errors.checkInTime = 'وقت الدخول غير صحيح. استخدم صيغة 24 ساعة مثل 15:00.';
  }

  const checkOutTime = draft.checkOutTime.trim();
  if (!checkOutTime) errors.checkOutTime = 'وقت الخروج مطلوب.';
  else if (!isValidTimeOfDay(checkOutTime)) {
    errors.checkOutTime = 'وقت الخروج غير صحيح. استخدم صيغة 24 ساعة مثل 12:00.';
  }

  const paymentInstructions = draft.paymentInstructions.trim();
  if (!paymentInstructions) {
    errors.paymentInstructions = 'تعليمات الدفع مطلوبة عشان البوت يرسلها للضيف.';
  } else if (paymentInstructions.length > MAX_PAYMENT_INSTRUCTIONS_LENGTH) {
    errors.paymentInstructions = `تعليمات الدفع طويلة جداً (الحد ${MAX_PAYMENT_INSTRUCTIONS_LENGTH} حرف).`;
  } else if (containsLink(paymentInstructions)) {
    errors.paymentInstructions = 'ما مسموح تحط روابط في تعليمات الدفع.';
  }

  return errors;
}

export function settingsErrorList(errors: SettingsErrors): string[] {
  const order: Array<keyof SettingsErrors> = [
    'stayName',
    'city',
    'location',
    'mapsUrl',
    'description',
    'supportPhone',
    'checkInTime',
    'checkOutTime',
    'paymentInstructions',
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

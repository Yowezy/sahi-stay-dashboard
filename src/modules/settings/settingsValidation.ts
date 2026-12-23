import type { StaySettings, StaySettingsUpdate } from '../../data/types';
import {
  containsLink,
  isValidIban,
  isValidPhoneNumber,
  isValidTimeOfDay,
  normalizeIban,
} from '../../shared/validation';

export type SettingsFormDraft = StaySettingsUpdate;

export type SettingsErrors = Partial<Record<keyof SettingsFormDraft | 'form', string>>;

const MAX_NAME_LENGTH = 120;
const MAX_CITY_LENGTH = 80;
const MAX_DESCRIPTION_LENGTH = 500;
const MAX_PAYMENT_INSTRUCTIONS_LENGTH = 500;
const MAX_TRANSFER_FIELD_LENGTH = 120;

export const TRANSFER_FIELD_LABELS: Record<'bankName' | 'accountName' | 'iban', string> = {
  bankName: 'اسم البنك',
  accountName: 'اسم الحساب',
  iban: 'رقم الآيبان (IBAN)',
};

export function toSettingsDraft(settings: StaySettings): SettingsFormDraft {
  return {
    stayName: settings.stayName,
    city: settings.city,
    description: settings.description,
    supportPhone: settings.supportPhone,
    alertPhone: settings.alertPhone,
    checkInTime: settings.checkInTime,
    checkOutTime: settings.checkOutTime,
    paymentInstructions: settings.paymentInstructions,
    bankName: settings.bankName,
    accountName: settings.accountName,
    iban: settings.iban,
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

  const description = draft.description.trim();
  if (description.length > MAX_DESCRIPTION_LENGTH) {
    errors.description = `وصف المنشأة طويل جداً (الحد ${MAX_DESCRIPTION_LENGTH} حرف).`;
  } else if (containsLink(description)) {
    errors.description = 'لا تحط رابط في وصف المنشأة.';
  }

  const supportPhone = draft.supportPhone.trim();
  if (supportPhone && !isValidPhoneNumber(supportPhone)) {
    errors.supportPhone = 'رقم التواصل غير صحيح. تأكد من الرقم.';
  }

  const alertPhone = draft.alertPhone.trim();
  if (alertPhone && !isValidPhoneNumber(alertPhone)) {
    errors.alertPhone = 'رقم جوال تنبيهات المالك غير صحيح. تأكد من الرقم.';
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

  const bankName = draft.bankName.trim();
  if (bankName.length > MAX_TRANSFER_FIELD_LENGTH) {
    errors.bankName = `اسم البنك طويل جداً (الحد ${MAX_TRANSFER_FIELD_LENGTH} حرف).`;
  }
  const accountName = draft.accountName.trim();
  if (accountName.length > MAX_TRANSFER_FIELD_LENGTH) {
    errors.accountName = `اسم الحساب طويل جداً (الحد ${MAX_TRANSFER_FIELD_LENGTH} حرف).`;
  }
  const iban = normalizeIban(draft.iban);
  if (iban && !isValidIban(iban)) {
    errors.iban = 'رقم الآيبان غير صحيح. تأكد من الصيغة الدولية (مثال: SA...).';
  }
  const hasStructuredTransfer = Boolean(bankName || accountName || iban);

  const paymentInstructions = draft.paymentInstructions.trim();
  if (!paymentInstructions && !hasStructuredTransfer) {
    errors.paymentInstructions = 'تعليمات الدفع مطلوبة عشان البوت يرسلها للضيف.';
  } else if (paymentInstructions.length > MAX_PAYMENT_INSTRUCTIONS_LENGTH) {
    errors.paymentInstructions = `تعليمات الدفع طويلة جداً (الحد ${MAX_PAYMENT_INSTRUCTIONS_LENGTH} حرف).`;
  } else if (containsLink(paymentInstructions)) {
    errors.paymentInstructions = 'ما مسموح تحط روابط في تعليمات الدفع.';
  }

  return errors;
}

export function missingTransferFields(
  fields: Pick<SettingsFormDraft, 'bankName' | 'accountName' | 'iban'>,
): Array<keyof typeof TRANSFER_FIELD_LABELS> {
  return (['bankName', 'accountName', 'iban'] as const).filter(
    (key) => !fields[key].trim(),
  );
}

export function settingsErrorList(errors: SettingsErrors): string[] {
  const order: Array<keyof SettingsErrors> = [
    'stayName',
    'city',
    'description',
    'supportPhone',
    'alertPhone',
    'checkInTime',
    'checkOutTime',
    'paymentInstructions',
    'bankName',
    'accountName',
    'iban',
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

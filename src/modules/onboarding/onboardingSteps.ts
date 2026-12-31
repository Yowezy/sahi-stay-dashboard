import type {
  OnboardingMissingCode,
  OnboardingStatus,
} from '../../data/repositories/OnboardingRepository';
import {
  validateApartmentDraft,
  type ApartmentErrors,
  type ApartmentFormDraft,
} from '../apartments/apartmentValidation';
import {
  validateSettingsDraft,
  type SettingsErrors,
  type SettingsFormDraft,
} from '../settings/settingsValidation';

export type OnboardingStep = 1 | 2 | 3 | 4;

export const ONBOARDING_STEP_LABELS: Record<OnboardingStep, string> = {
  1: 'الشقة',
  2: 'الدفع والتنبيهات',
  3: 'ربط واتساب',
  4: 'المراجعة والتفعيل',
};

export const ONBOARDING_MISSING_LABELS: Record<OnboardingMissingCode, string> = {
  apartment: 'إضافة شقة',
  bank_name: 'اسم البنك',
  account_name: 'اسم صاحب الحساب البنكي',
  iban: 'رقم الآيبان',
  alert_phone: 'رقم جوال التنبيهات',
  whatsapp: 'ربط واتساب',
};

/** Resumable entry point: the first step the server still reports as incomplete. */
export function firstIncompleteStep(status: OnboardingStatus): OnboardingStep {
  if (!status.steps.apartment.done) return 1;
  if (!status.steps.payment.done) return 2;
  if (!status.steps.whatsapp.done) return 3;
  return 4;
}

export function stepForMissingCode(code: OnboardingMissingCode): OnboardingStep {
  switch (code) {
    case 'apartment':
      return 1;
    case 'bank_name':
    case 'account_name':
    case 'iban':
    case 'alert_phone':
      return 2;
    case 'whatsapp':
      return 3;
  }
}

/** Every missing code derivable from a status payload, in step order. */
export function missingCodesFromStatus(status: OnboardingStatus): OnboardingMissingCode[] {
  const missing: OnboardingMissingCode[] = [];
  if (!status.steps.apartment.done) missing.push('apartment');
  missing.push(...status.steps.payment.missing);
  if (!status.steps.whatsapp.done) missing.push('whatsapp');
  return missing;
}

export type OnboardingMissingGroupKey = 'apartment' | 'payment' | 'alert' | 'whatsapp';

export interface OnboardingMissingGroup {
  key: OnboardingMissingGroupKey;
  label: string;
}

const PAYMENT_IDENTITY_CODES: readonly OnboardingMissingCode[] = [
  'bank_name',
  'account_name',
  'iban',
];

/**
 * Missing setup grouped by the names the owner recognises, in step order.
 * The alert phone is its own group even though it is collected with payment.
 */
export function onboardingMissingGroups(status: OnboardingStatus): OnboardingMissingGroup[] {
  const groups: OnboardingMissingGroup[] = [];
  if (!status.steps.apartment.done) groups.push({ key: 'apartment', label: 'الشقة' });
  const paymentMissing = status.steps.payment.missing;
  if (
    !status.steps.payment.done &&
    (paymentMissing.length === 0 ||
      paymentMissing.some((code) => PAYMENT_IDENTITY_CODES.includes(code)))
  ) {
    groups.push({ key: 'payment', label: 'بيانات الدفع' });
  }
  if (paymentMissing.includes('alert_phone')) {
    groups.push({ key: 'alert', label: 'رقم جوال التنبيهات' });
  }
  if (!status.steps.whatsapp.done) groups.push({ key: 'whatsapp', label: 'ربط واتساب' });
  return groups;
}

/** The bot cannot take bookings while WhatsApp or the payment identity is missing. */
export function onboardingBlocksBotBookings(status: OnboardingStatus): boolean {
  return onboardingMissingGroups(status).some(
    (group) => group.key === 'payment' || group.key === 'whatsapp',
  );
}

const APARTMENT_VISIBLE_FIELDS: Array<keyof ApartmentFormDraft> = [
  'name',
  'city',
  'district',
  'locationUrl',
  'pricePerNightSar',
  'maxGuests',
  'bedrooms',
  'bathrooms',
];

/**
 * Step 1 validation reuses the apartment draft rules, limited to the fields
 * onboarding shows; entry details stay editable later from the dashboard.
 */
export function validateOnboardingApartment(draft: ApartmentFormDraft): ApartmentErrors {
  const all = validateApartmentDraft(draft);
  const errors: ApartmentErrors = {};
  for (const field of APARTMENT_VISIBLE_FIELDS) {
    if (all[field]) errors[field] = all[field];
  }
  return errors;
}

const SETTINGS_VISIBLE_FIELDS: Array<keyof SettingsFormDraft> = [
  'bankName',
  'accountName',
  'iban',
  'alertPhone',
  'checkInTime',
  'checkOutTime',
  'supportPhone',
];

/**
 * Step 2 validation reuses the settings rules for the visible fields, and
 * additionally requires the transfer identity plus the alert phone: the bot
 * cannot quote payment details or alert the owner without them.
 */
export function validateOnboardingSettings(draft: SettingsFormDraft): SettingsErrors {
  const all = validateSettingsDraft(draft);
  const errors: SettingsErrors = {};
  for (const field of SETTINGS_VISIBLE_FIELDS) {
    if (all[field]) errors[field] = all[field];
  }
  if (!draft.bankName.trim()) errors.bankName = 'اسم البنك مطلوب.';
  if (!draft.accountName.trim()) errors.accountName = 'اسم صاحب الحساب البنكي مطلوب.';
  if (!draft.iban.trim()) errors.iban = 'رقم الآيبان مطلوب.';
  if (!draft.alertPhone.trim()) {
    errors.alertPhone = 'رقم جوال التنبيهات مطلوب عشان توصلك تنبيهات الحجوزات.';
  }
  return errors;
}

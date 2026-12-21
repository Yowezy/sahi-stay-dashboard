import { describe, expect, it } from 'vitest';
import {
  MAPS_URL_REQUIRED_MESSAGE,
  settingsErrorList,
  validateSettingsDraft,
  type SettingsFormDraft,
} from './settingsValidation';

function validDraft(): SettingsFormDraft {
  return {
    stayName: 'صاحي للشقق',
    city: 'الرياض',
    description: 'شقق مفروشة بضيافة سعودية.',
    location: 'حي الياسمين، طريق أنس بن مالك',
    mapsUrl: 'https://maps.google.com/?q=sahi-stay',
    supportPhone: '0551234567',
    checkInTime: '15:00',
    checkOutTime: '12:00',
    paymentInstructions: 'حوّل المبلغ وأرسل صورة الإيصال في واتساب.',
    staffHandoffEnabled: false,
  };
}

describe('settings validation', () => {
  it('accepts a complete valid settings draft', () => {
    expect(validateSettingsDraft(validDraft())).toEqual({});
  });

  it('requires stay name, location, maps link, times and payment instructions', () => {
    const errors = validateSettingsDraft({
      stayName: '',
      city: '',
      description: '',
      location: '',
      mapsUrl: '',
      supportPhone: '',
      checkInTime: '',
      checkOutTime: '',
      paymentInstructions: '',
      staffHandoffEnabled: false,
    });
    expect(errors.stayName).toBeDefined();
    expect(errors.city).toBeDefined();
    expect(errors.location).toBeDefined();
    expect(errors.mapsUrl).toBe(MAPS_URL_REQUIRED_MESSAGE);
    expect(errors.checkInTime).toBeDefined();
    expect(errors.checkOutTime).toBeDefined();
    expect(errors.paymentInstructions).toBeDefined();
    expect(settingsErrorList(errors).length).toBe(7);
  });

  it('rejects invalid maps URL, phone, time, links and long text', () => {
    expect(
      validateSettingsDraft({ ...validDraft(), mapsUrl: 'https://example.com/maps' }).mapsUrl,
    ).toContain('Google Maps');
    expect(
      validateSettingsDraft({ ...validDraft(), supportPhone: 'abc' }).supportPhone,
    ).toContain('غير صحيح');
    expect(
      validateSettingsDraft({ ...validDraft(), checkInTime: '3:00' }).checkInTime,
    ).toContain('24 ساعة');
    expect(
      validateSettingsDraft({ ...validDraft(), checkOutTime: '25:00' }).checkOutTime,
    ).toContain('غير صحيح');
    expect(
      validateSettingsDraft({ ...validDraft(), description: 'شاهد https://x.com' }).description,
    ).toContain('رابط');
    expect(
      validateSettingsDraft({ ...validDraft(), paymentInstructions: 'https://pay.example' })
        .paymentInstructions,
    ).toContain('روابط');
    expect(
      validateSettingsDraft({ ...validDraft(), paymentInstructions: 'x'.repeat(501) })
        .paymentInstructions,
    ).toContain('طويلة');
    expect(
      validateSettingsDraft({ ...validDraft(), stayName: 'أ'.repeat(121) }).stayName,
    ).toContain('طويل');
  });

  it('deduplicates repeated error messages', () => {
    const message = 'خطأ';
    const list = settingsErrorList({ stayName: message, city: message, form: message });
    expect(list).toEqual([message]);
  });
});

import { describe, expect, it } from 'vitest';
import {
  MAPS_URL_REQUIRED_MESSAGE,
  missingTransferFields,
  settingsErrorList,
  toSettingsDraft,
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
    alertPhone: '0500000001',
    checkInTime: '15:00',
    checkOutTime: '12:00',
    paymentInstructions: 'حوّل المبلغ وأرسل صورة الإيصال في واتساب.',
    bankName: 'بنك تجريبي',
    accountName: 'صاحي للشقق',
    iban: 'SA0000000000000000000000',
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
      alertPhone: '',
      checkInTime: '',
      checkOutTime: '',
      paymentInstructions: '',
      bankName: '',
      accountName: '',
      iban: '',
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

  it('validates structured transfer fields, owner alert phone, and IBAN normalization', () => {
    const invalid = validateSettingsDraft({
      ...validDraft(),
      alertPhone: '12',
      bankName: 'ب'.repeat(121),
      accountName: 'ح'.repeat(121),
      iban: 'NOT-AN-IBAN',
    });
    expect(invalid.alertPhone).toContain('تنبيهات المالك');
    expect(invalid.bankName).toContain('اسم البنك طويل');
    expect(invalid.accountName).toContain('اسم الحساب طويل');
    expect(invalid.iban).toContain('الآيبان');

    const structuredOnly = {
      ...validDraft(),
      paymentInstructions: '',
      bankName: 'بنك تجريبي',
      accountName: 'صاحي للشقق',
      iban: 'sa 0000-0000-0000-0000-0000-00',
    };
    expect(validateSettingsDraft(structuredOnly)).toEqual({});
    expect(
      validateSettingsDraft({ ...validDraft(), alertPhone: '' }).alertPhone,
    ).toBeUndefined();
    expect(missingTransferFields(structuredOnly)).toEqual([]);
    expect(
      missingTransferFields({ ...structuredOnly, bankName: '', iban: '   ' }),
    ).toEqual(['bankName', 'iban']);
  });

  it('prefills all editable settings fields including structured transfer data', () => {
    const draft = toSettingsDraft({
      stayId: 'stay-1',
      stayName: 'صاحي للشقق',
      city: 'الرياض',
      description: '',
      location: 'حي الاختبار',
      mapsUrl: 'https://maps.google.com/?q=stay',
      ownerPhone: '+966 50 000 0000',
      ownerAlertNumber: '0500000001',
      alertPhone: '0500000001',
      alertPhoneConfigured: true,
      supportPhone: '',
      checkInTime: '15:00',
      checkOutTime: '12:00',
      paymentInstructions: 'حوّل المبلغ.',
      bankName: 'بنك تجريبي',
      accountName: 'صاحي للشقق',
      iban: 'SA0000000000000000000000',
      whatsappStatus: 'connected',
      whatsappNumber: '',
      staffHandoffEnabled: false,
    });
    expect(draft).toMatchObject({
      alertPhone: '0500000001',
      bankName: 'بنك تجريبي',
      accountName: 'صاحي للشقق',
      iban: 'SA0000000000000000000000',
    });
  });
});

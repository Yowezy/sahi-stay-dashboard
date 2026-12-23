import { describe, expect, it } from 'vitest';
import {
  apartmentErrorList,
  apartmentPriceHint,
  createApartmentDraft,
  draftCoordinates,
  toApartmentInput,
  validateApartmentDraft,
} from './apartmentValidation';

function validDraft() {
  return {
    ...createApartmentDraft(null),
    name: 'شقة النخيل',
    city: 'الرياض',
    district: 'حي النخيل',
    locationUrl: 'https://maps.google.com/?q=nakhil',
    pricePerNightSar: '450',
    maxGuests: '4',
    bedrooms: '2',
    bathrooms: '2',
  };
}

describe('apartment validation', () => {
  it('requires a name and positive nightly price, validates an optional location link', () => {
    const empty = createApartmentDraft(null);
    const errors = validateApartmentDraft({ ...empty, name: '', locationUrl: '', pricePerNightSar: '' });
    expect(errors.name).toBeDefined();
    expect(errors.locationUrl).toBeUndefined();
    expect(errors.pricePerNightSar).toBeDefined();
    expect(apartmentErrorList(errors).length).toBeGreaterThan(0);

    const invalidUrl = validateApartmentDraft({
      ...validDraft(),
      locationUrl: 'https://example.com/apt',
    });
    expect(invalidUrl.locationUrl).toContain('خرائط Google');

    expect(validateApartmentDraft({ ...validDraft(), pricePerNightSar: '0' }).pricePerNightSar).toBeDefined();
    expect(validateApartmentDraft({ ...validDraft(), pricePerNightSar: '12.345' }).pricePerNightSar).toContain('خانتين');
    expect(validateApartmentDraft({ ...validDraft(), maxGuests: '0' }).maxGuests).toBeDefined();
    expect(validateApartmentDraft({ ...validDraft(), bedrooms: '30' }).bedrooms).toBeDefined();
    expect(validateApartmentDraft({ ...validDraft(), notes: 'شاهد https://x.com' }).notes).toContain('رابط');
  });

  it('validates optional coordinates, converts valid pairs, and drops incomplete/invalid pin data', () => {
    expect(validateApartmentDraft({ ...validDraft(), latitude: '12.3456', longitude: '45.6789' })).toEqual({});
    expect(toApartmentInput({ ...validDraft(), latitude: '12.3456', longitude: '45.6789' })).toMatchObject({
      latitude: 12.3456,
      longitude: 45.6789,
    });
    expect(validateApartmentDraft({ ...validDraft(), latitude: '', longitude: '' })).toEqual({});
    expect(toApartmentInput({ ...validDraft(), latitude: '', longitude: '' })).toMatchObject({
      latitude: null,
      longitude: null,
    });

    expect(validateApartmentDraft({ ...validDraft(), latitude: '12', longitude: '' }).longitude).toContain(
      'خط الطول مطلوب',
    );
    expect(validateApartmentDraft({ ...validDraft(), latitude: '91', longitude: '45' }).latitude).toContain(
      'بين -90 و90',
    );
    expect(validateApartmentDraft({ ...validDraft(), latitude: '12', longitude: '-181' }).longitude).toContain(
      'بين -180 و180',
    );
    expect(
      validateApartmentDraft({ ...validDraft(), latitude: 'abc', longitude: '45' }).latitude,
    ).toContain('بين -90 و90');
    expect(draftCoordinates({ latitude: '12', longitude: '' })).toEqual({
      latitude: null,
      longitude: null,
    });
    expect(draftCoordinates({ latitude: '91', longitude: '45' })).toEqual({
      latitude: null,
      longitude: null,
    });
  });

  it('accepts a valid draft and converts it to input with sorted unique blocked dates', () => {
    const draft = {
      ...validDraft(),
      notes: '  قريب من المسجد  ',
      blockedDates: ['2026-12-25', '2026-12-20', '2026-12-25'],
    };
    expect(validateApartmentDraft(draft)).toEqual({});
    expect(toApartmentInput(draft)).toEqual({
      name: 'شقة النخيل',
      city: 'الرياض',
      district: 'حي النخيل',
      locationUrl: 'https://maps.google.com/?q=nakhil',
      latitude: null,
      longitude: null,
      pricePerNightSar: 450,
      maxGuests: 4,
      bedrooms: 2,
      bathrooms: 2,
      notes: 'قريب من المسجد',
      blockedDates: ['2026-12-20', '2026-12-25'],
      unitNumber: '',
      buildingOrFloor: '',
      entryMethod: '',
      accessCode: '',
      parkingInstructions: '',
      wifiNetworkName: '',
      wifiPassword: '',
      additionalEntryInstructions: '',
    });
    expect(apartmentPriceHint('450')).toContain('450 ر.س');
    expect(apartmentPriceHint('')).toContain('سعر الليلة');
  });

  it('prefills an existing apartment for editing', () => {
    const draft = createApartmentDraft({
      id: 'apt-1',
      stayId: 'stay-1',
      name: 'شقة الياسمين',
      city: 'الرياض',
      district: 'حي الياسمين',
      locationUrl: 'https://maps.google.com/?q=yasmin',
      pricePerNightSar: 420,
      maxGuests: 4,
      bedrooms: 2,
      bathrooms: 2,
      notes: 'ملاحظة',
      latitude: 12.3456,
      longitude: 45.6789,
      blockedDates: ['2026-12-23'],
      unitNumber: '12A',
      buildingOrFloor: 'الدور الثاني',
      entryMethod: 'صندوق تجريبي',
      accessCode: 'TEST-ONLY-1234',
      parkingInstructions: 'موقف تجريبي',
      wifiNetworkName: 'TEST-ONLY-WIFI',
      wifiPassword: 'TEST-ONLY-PASS',
      additionalEntryInstructions: 'تعليمات تجريبية',
      createdAt: '2026-11-01T08:00:00.000Z',
    });
    expect(draft.name).toBe('شقة الياسمين');
    expect(draft.pricePerNightSar).toBe('420');
    expect(draft.blockedDates).toEqual(['2026-12-23']);
    expect(draft).toMatchObject({
      unitNumber: '12A',
      buildingOrFloor: 'الدور الثاني',
      entryMethod: 'صندوق تجريبي',
      accessCode: 'TEST-ONLY-1234',
      parkingInstructions: 'موقف تجريبي',
      wifiNetworkName: 'TEST-ONLY-WIFI',
      wifiPassword: 'TEST-ONLY-PASS',
      additionalEntryInstructions: 'تعليمات تجريبية',
      latitude: '12.3456',
      longitude: '45.6789',
    });
  });

  it('trims entry-detail edges, keeps inner text, allows empties and names real Arabic errors', () => {
    const draft = {
      ...validDraft(),
      unitNumber: '  وحدة A-101  ',
      buildingOrFloor: '  المبنى ب — الدور 2  ',
      entryMethod: '  TEST-ONLY: الصندوق بجانب الباب  ',
      accessCode: '  TEST-ONLY-CODE-0000  ',
      parkingInstructions: '  موقف 7  ',
      wifiNetworkName: '  TEST-ONLY-WIFI  ',
      wifiPassword: '  TEST-ONLY-PASS-0000  ',
      additionalEntryInstructions: '  سطر أول\nTEST-ONLY-EXTRA  ',
    };
    expect(validateApartmentDraft(draft)).toEqual({});
    expect(toApartmentInput(draft)).toMatchObject({
      unitNumber: 'وحدة A-101',
      buildingOrFloor: 'المبنى ب — الدور 2',
      entryMethod: 'TEST-ONLY: الصندوق بجانب الباب',
      accessCode: 'TEST-ONLY-CODE-0000',
      parkingInstructions: 'موقف 7',
      wifiNetworkName: 'TEST-ONLY-WIFI',
      wifiPassword: 'TEST-ONLY-PASS-0000',
      additionalEntryInstructions: 'سطر أول\nTEST-ONLY-EXTRA',
    });

    const empty = {
      ...validDraft(),
      unitNumber: '',
      buildingOrFloor: '',
      entryMethod: '',
      accessCode: '',
      parkingInstructions: '',
      wifiNetworkName: '',
      wifiPassword: '',
      additionalEntryInstructions: '',
    };
    expect(validateApartmentDraft(empty)).toEqual({});

    const tooLong = {
      ...validDraft(),
      unitNumber: '1'.repeat(31),
      buildingOrFloor: 'ب'.repeat(121),
      entryMethod: 'ط'.repeat(501),
      accessCode: 'C'.repeat(101),
      parkingInstructions: 'م'.repeat(501),
      wifiNetworkName: 'W'.repeat(101),
      wifiPassword: 'P'.repeat(101),
      additionalEntryInstructions: 'ت'.repeat(1001),
    };
    const errors = validateApartmentDraft(tooLong);
    expect(errors.unitNumber).toBe('قيمة «رقم الوحدة» طويلة جداً (الحد 30 حرفاً).');
    expect(errors.buildingOrFloor).toBe('قيمة «المبنى أو الدور» طويلة جداً (الحد 120 حرفاً).');
    expect(errors.entryMethod).toBe('قيمة «طريقة الدخول» طويلة جداً (الحد 500 حرفاً).');
    expect(errors.accessCode).toBe('قيمة «رمز الدخول» طويلة جداً (الحد 100 حرفاً).');
    expect(errors.parkingInstructions).toBe('قيمة «الموقف» طويلة جداً (الحد 500 حرفاً).');
    expect(errors.wifiNetworkName).toBe('قيمة «اسم شبكة الواي فاي» طويلة جداً (الحد 100 حرفاً).');
    expect(errors.wifiPassword).toBe('قيمة «كلمة مرور الواي فاي» طويلة جداً (الحد 100 حرفاً).');
    expect(errors.additionalEntryInstructions).toBe(
      'قيمة «تعليمات إضافية» طويلة جداً (الحد 1000 حرفاً).',
    );
    expect(apartmentErrorList(errors)).toEqual([
      'قيمة «رقم الوحدة» طويلة جداً (الحد 30 حرفاً).',
      'قيمة «المبنى أو الدور» طويلة جداً (الحد 120 حرفاً).',
      'قيمة «طريقة الدخول» طويلة جداً (الحد 500 حرفاً).',
      'قيمة «رمز الدخول» طويلة جداً (الحد 100 حرفاً).',
      'قيمة «الموقف» طويلة جداً (الحد 500 حرفاً).',
      'قيمة «اسم شبكة الواي فاي» طويلة جداً (الحد 100 حرفاً).',
      'قيمة «كلمة مرور الواي فاي» طويلة جداً (الحد 100 حرفاً).',
      'قيمة «تعليمات إضافية» طويلة جداً (الحد 1000 حرفاً).',
    ]);
  });
});

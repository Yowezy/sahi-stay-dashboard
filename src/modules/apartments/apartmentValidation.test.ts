import { describe, expect, it } from 'vitest';
import {
  apartmentErrorList,
  apartmentPriceHint,
  createApartmentDraft,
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
  it('requires a name, a Google location link and a positive nightly price', () => {
    const empty = createApartmentDraft(null);
    const errors = validateApartmentDraft({ ...empty, name: '', locationUrl: '', pricePerNightSar: '' });
    expect(errors.name).toBeDefined();
    expect(errors.locationUrl).toBeDefined();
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
      pricePerNightSar: 450,
      maxGuests: 4,
      bedrooms: 2,
      bathrooms: 2,
      notes: 'قريب من المسجد',
      blockedDates: ['2026-12-20', '2026-12-25'],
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
      blockedDates: ['2026-12-23'],
      createdAt: '2026-11-01T08:00:00.000Z',
    });
    expect(draft.name).toBe('شقة الياسمين');
    expect(draft.pricePerNightSar).toBe('420');
    expect(draft.blockedDates).toEqual(['2026-12-23']);
  });
});

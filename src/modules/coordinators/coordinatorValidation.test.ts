import { describe, expect, it } from 'vitest';
import {
  coordinatorErrorList,
  createCoordinatorDraft,
  toCoordinatorInput,
  validateCoordinatorDraft,
} from './coordinatorValidation';

function validDraft() {
  return {
    ...createCoordinatorDraft(null),
    name: 'سارة الحربي',
    phone: '0551112233',
    role: 'منسقة الحجوزات',
    apartmentIds: ['apt-yasmin'],
  };
}

describe('coordinator validation', () => {
  it('validates required fields and phone format', () => {
    const errors = validateCoordinatorDraft(
      { ...createCoordinatorDraft(null) },
      ['apt-yasmin'],
    );
    expect(errors.name).toBeDefined();
    expect(errors.phone).toBeDefined();
    expect(errors.role).toBeDefined();
    expect(coordinatorErrorList(errors).length).toBeGreaterThan(0);

    expect(
      validateCoordinatorDraft({ ...validDraft(), phone: '12' }, ['apt-yasmin']).phone,
    ).toContain('غير صحيح');
    expect(
      validateCoordinatorDraft(
        { ...validDraft(), apartmentIds: ['apt-missing'] },
        ['apt-yasmin'],
      ).apartmentIds,
    ).toContain('غير موجودة');
    expect(
      validateCoordinatorDraft({ ...validDraft(), notes: 'www.example.com' }, ['apt-yasmin'])
        .notes,
    ).toContain('روابط');
  });

  it('accepts valid input and normalizes it', () => {
    const draft = { ...validDraft(), name: '  سارة الحربي  ', apartmentIds: ['apt-yasmin', 'apt-yasmin'] };
    expect(validateCoordinatorDraft(draft, ['apt-yasmin'])).toEqual({});
    expect(toCoordinatorInput(draft)).toEqual({
      name: 'سارة الحربي',
      phone: '0551112233',
      role: 'منسقة الحجوزات',
      apartmentIds: ['apt-yasmin'],
      notes: '',
    });
  });

  it('prefills editing drafts', () => {
    const draft = createCoordinatorDraft({
      id: 'coord-1',
      stayId: 'stay-1',
      name: 'عبدالله القحطاني',
      phone: '0554445566',
      role: 'مشرف الشقق',
      apartmentIds: ['apt-malqa'],
      notes: '',
      createdAt: '2026-11-01T08:00:00.000Z',
    });
    expect(draft.name).toBe('عبدالله القحطاني');
    expect(draft.apartmentIds).toEqual(['apt-malqa']);
  });
});

import type { Coordinator, CoordinatorInput } from '../../data/types';
import { containsLink, isValidPhoneNumber } from '../../shared/validation';

export interface CoordinatorFormDraft {
  name: string;
  phone: string;
  role: string;
  apartmentIds: string[];
  notes: string;
}

export type CoordinatorErrors = Partial<Record<keyof CoordinatorFormDraft | 'form', string>>;

export function createCoordinatorDraft(coordinator?: Coordinator | null): CoordinatorFormDraft {
  return {
    name: coordinator?.name ?? '',
    phone: coordinator?.phone ?? '',
    role: coordinator?.role ?? '',
    apartmentIds: coordinator ? [...coordinator.apartmentIds] : [],
    notes: coordinator?.notes ?? '',
  };
}

export function validateCoordinatorDraft(
  draft: CoordinatorFormDraft,
  validApartmentIds: string[],
): CoordinatorErrors {
  const errors: CoordinatorErrors = {};

  const name = draft.name.trim();
  if (!name) errors.name = 'اسم المنسق مطلوب.';
  else if (name.length < 2) errors.name = 'اسم المنسق قصير جداً.';
  else if (name.length > 120) errors.name = 'اسم المنسق طويل جداً (الحد 120 حرفاً).';

  const phone = draft.phone.trim();
  if (!phone) errors.phone = 'رقم جوال المنسق مطلوب.';
  else if (!isValidPhoneNumber(phone)) {
    errors.phone = 'رقم جوال المنسق غير صحيح. تأكد من الرقم.';
  }

  const role = draft.role.trim();
  if (!role) errors.role = 'الدور مطلوب.';
  else if (role.length > 80) errors.role = 'الدور طويل جداً (الحد 80 حرفاً).';

  const allowed = new Set(validApartmentIds);
  if (draft.apartmentIds.some((id) => !allowed.has(id))) {
    errors.apartmentIds = 'فيه شقة غير موجودة في قائمة الشقق المسندة.';
  }

  const notes = draft.notes.trim();
  if (notes.length > 500) errors.notes = 'ملاحظات المنسق طويلة جداً (الحد 500 حرف).';
  else if (containsLink(notes)) errors.notes = 'ما مسموح تحط روابط في ملاحظات المنسق.';

  return errors;
}

export function coordinatorErrorList(errors: CoordinatorErrors): string[] {
  const order: Array<keyof CoordinatorErrors> = [
    'name',
    'phone',
    'role',
    'apartmentIds',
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

export function toCoordinatorInput(draft: CoordinatorFormDraft): CoordinatorInput {
  return {
    name: draft.name.trim(),
    phone: draft.phone.trim(),
    role: draft.role.trim(),
    apartmentIds: [...new Set(draft.apartmentIds)],
    notes: draft.notes.trim(),
  };
}

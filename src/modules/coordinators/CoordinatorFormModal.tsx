import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useData } from '../../app/DataProvider';
import { useToast } from '../../app/ToastProvider';
import { FormErrorSummary, FormField } from '../../components/FormField';
import { Modal } from '../../components/Modal';
import { Button } from '../../components/ui/button';
import { Checkbox } from '../../components/ui/checkbox';
import { Input } from '../../components/ui/input';
import { Textarea } from '../../components/ui/textarea';
import { toArabicErrorMessage } from '../../data/api/errors';
import type { Apartment, Coordinator } from '../../data/types';
import {
  coordinatorErrorList,
  createCoordinatorDraft,
  toCoordinatorInput,
  validateCoordinatorDraft,
  type CoordinatorErrors,
  type CoordinatorFormDraft,
} from './coordinatorValidation';

interface CoordinatorFormModalProps {
  coordinator: Coordinator | null;
  apartments: Apartment[];
  onClose: () => void;
}

const FIELD_ORDER: Array<keyof CoordinatorFormDraft> = [
  'name',
  'phone',
  'role',
  'apartmentIds',
  'notes',
];

export function CoordinatorFormModal({
  coordinator,
  apartments,
  onClose,
}: CoordinatorFormModalProps) {
  const { repositories, invalidate } = useData();
  const { toast } = useToast();
  const [draft, setDraft] = useState<CoordinatorFormDraft>(() =>
    createCoordinatorDraft(coordinator),
  );
  const [errors, setErrors] = useState<CoordinatorErrors>({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const isEdit = Boolean(coordinator);
  const errorList = useMemo(() => coordinatorErrorList(errors), [errors]);

  function updateField<K extends keyof CoordinatorFormDraft>(
    field: K,
    value: CoordinatorFormDraft[K],
  ) {
    setDraft((previous) => ({ ...previous, [field]: value }));
    setSubmitError('');
    setErrors((previous) => {
      if (!(field in previous) && !('form' in previous)) return previous;
      const next = { ...previous };
      delete next[field];
      delete next.form;
      return next;
    });
  }

  function toggleApartment(id: string, checked: boolean) {
    updateField(
      'apartmentIds',
      checked
        ? [...draft.apartmentIds, id]
        : draft.apartmentIds.filter((apartmentId) => apartmentId !== id),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) return;
    const nextErrors = validateCoordinatorDraft(
      draft,
      apartments.map((apartment) => apartment.id),
    );
    setErrors(nextErrors);
    const messages = coordinatorErrorList(nextErrors);
    if (messages.length > 0) {
      const first = FIELD_ORDER.find((field) => nextErrors[field]);
      if (first) document.getElementById(`coordinator-${first}`)?.focus();
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setSubmitError('');
    try {
      const input = toCoordinatorInput(draft);
      if (coordinator) {
        const updated = await repositories.coordinators.update(coordinator.id, input);
        toast(`تم تحديث بيانات المنسق ${updated.name}.`);
      } else {
        const created = await repositories.coordinators.create(input);
        toast(`تمت إضافة المنسق ${created.name}.`);
      }
      invalidate();
      onClose();
    } catch (caught) {
      const message = toArabicErrorMessage(caught);
      setSubmitError(message);
      setErrors({ form: message });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      title={isEdit ? 'تعديل المنسق' : 'منسق جديد'}
      onClose={() => {
        if (!saving) onClose();
      }}
      size="md"
      footer={
        <>
          <Button type="submit" form="coordinator-form" disabled={saving}>
            {saving ? 'جاري الحفظ…' : isEdit ? 'حفظ التعديلات' : 'إضافة المنسق'}
          </Button>
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            إلغاء
          </Button>
        </>
      }
    >
      <form
        id="coordinator-form"
        className="form-grid grid grid-cols-1 gap-4 sm:grid-cols-2"
        noValidate
        onSubmit={handleSubmit}
      >
        {errorList.length > 0 ? (
          <div className="col-span-full">
            <FormErrorSummary errors={errorList} />
          </div>
        ) : null}

        <FormField id="coordinator-name" label="اسم المنسق" required error={errors.name}>
          <Input
            id="coordinator-name"
            type="text"
            value={draft.name}
            maxLength={120}
            disabled={saving}
            autoComplete="name"
            placeholder="مثال: سارة الحربي"
            onChange={(event) => updateField('name', event.target.value)}
            aria-invalid={errors.name ? true : undefined}
          />
        </FormField>

        <FormField id="coordinator-phone" label="رقم الجوال" required error={errors.phone}>
          <Input
            id="coordinator-phone"
            type="tel"
            className="ltr"
            dir="ltr"
            value={draft.phone}
            maxLength={20}
            disabled={saving}
            inputMode="tel"
            autoComplete="tel"
            placeholder="05xxxxxxxx"
            onChange={(event) => updateField('phone', event.target.value)}
            aria-invalid={errors.phone ? true : undefined}
          />
        </FormField>

        <FormField
          id="coordinator-role"
          label="الدور"
          required
          error={errors.role}
          className="sm:col-span-2"
        >
          <Input
            id="coordinator-role"
            type="text"
            value={draft.role}
            maxLength={80}
            disabled={saving}
            placeholder="مثال: منسق الحجوزات"
            onChange={(event) => updateField('role', event.target.value)}
            aria-invalid={errors.role ? true : undefined}
          />
        </FormField>

        <fieldset className="field flex min-w-0 flex-col gap-1.5 sm:col-span-2">
          <legend className="field-label text-xs font-medium">
            الشقق المسندة
            <span className="ms-1 text-[10px] font-normal text-muted-foreground">
              (اتركها فارغة = كل الشقق)
            </span>
          </legend>
          {apartments.length === 0 ? (
            <p className="text-[11px] text-muted-foreground">ما فيه شقق مسجلة بعد.</p>
          ) : (
            <div className="check-grid grid grid-cols-1 gap-2 sm:grid-cols-2">
              {apartments.map((apartment) => {
                const checked = draft.apartmentIds.includes(apartment.id);
                return (
                  <label
                    key={apartment.id}
                    className="check-card flex min-h-11 cursor-pointer items-center gap-2.5 border border-border bg-card px-3 py-2 text-xs"
                  >
                    <Checkbox
                      checked={checked}
                      disabled={saving}
                      aria-label={`إسناد ${apartment.name}`}
                      onCheckedChange={(value) => toggleApartment(apartment.id, value === true)}
                    />
                    <span className="min-w-0 break-words">{apartment.name}</span>
                  </label>
                );
              })}
            </div>
          )}
          {errors.apartmentIds ? (
            <p className="field-error text-[11px] font-medium leading-5 text-destructive">
              {errors.apartmentIds}
            </p>
          ) : null}
        </fieldset>

        <FormField id="coordinator-notes" label="ملاحظات" error={errors.notes} className="sm:col-span-2">
          <Textarea
            id="coordinator-notes"
            rows={3}
            value={draft.notes}
            maxLength={500}
            disabled={saving}
            onChange={(event) => updateField('notes', event.target.value)}
            aria-invalid={errors.notes ? true : undefined}
          />
        </FormField>

        {submitError ? (
          <p
            className="col-span-full border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs font-medium text-destructive"
            role="alert"
          >
            {submitError}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}

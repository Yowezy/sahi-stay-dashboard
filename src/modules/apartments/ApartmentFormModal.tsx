import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useData } from '../../app/DataProvider';
import { useToast } from '../../app/ToastProvider';
import { FormErrorSummary, FormField } from '../../components/FormField';
import { Modal } from '../../components/Modal';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Textarea } from '../../components/ui/textarea';
import { toArabicErrorMessage } from '../../data/api/errors';
import { todayRiyadh } from '../../data/time';
import type { Apartment, Booking } from '../../data/types';
import { ApartmentCalendar } from './ApartmentCalendar';
import {
  apartmentErrorList,
  apartmentPriceHint,
  createApartmentDraft,
  toApartmentInput,
  validateApartmentDraft,
  type ApartmentErrors,
  type ApartmentFormDraft,
} from './apartmentValidation';

interface ApartmentFormModalProps {
  apartment: Apartment | null;
  bookings: Booking[];
  onClose: () => void;
}

const FIELD_ORDER: Array<keyof ApartmentFormDraft> = [
  'name',
  'city',
  'district',
  'locationUrl',
  'pricePerNightSar',
  'maxGuests',
  'bedrooms',
  'bathrooms',
  'notes',
];

export function ApartmentFormModal({ apartment, bookings, onClose }: ApartmentFormModalProps) {
  const { repositories, invalidate } = useData();
  const { toast } = useToast();
  const today = todayRiyadh();
  const [draft, setDraft] = useState<ApartmentFormDraft>(() => createApartmentDraft(apartment));
  const [errors, setErrors] = useState<ApartmentErrors>({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const isEdit = Boolean(apartment);
  const calendarBookings = useMemo(
    () => bookings.filter((booking) => booking.apartmentId === apartment?.id),
    [bookings, apartment?.id],
  );
  const errorList = useMemo(() => apartmentErrorList(errors), [errors]);

  function updateField<K extends keyof ApartmentFormDraft>(
    field: K,
    value: ApartmentFormDraft[K],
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

  function toggleBlocked(date: string) {
    setDraft((previous) => ({
      ...previous,
      blockedDates: previous.blockedDates.includes(date)
        ? previous.blockedDates.filter((item) => item !== date)
        : [...previous.blockedDates, date],
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) return;
    const nextErrors = validateApartmentDraft(draft);
    setErrors(nextErrors);
    const messages = apartmentErrorList(nextErrors);
    if (messages.length > 0) {
      const first = FIELD_ORDER.find((field) => nextErrors[field]);
      if (first) document.getElementById(`apartment-${first}`)?.focus();
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setSubmitError('');
    try {
      const input = toApartmentInput(draft);
      if (apartment) {
        const updated = await repositories.apartments.update(apartment.id, input);
        toast(`تم تحديث بيانات ${updated.name}.`);
      } else {
        const created = await repositories.apartments.create(input);
        toast(`تمت إضافة ${created.name}.`);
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
      title={isEdit ? 'تعديل الشقة' : 'شقة جديدة'}
      onClose={() => {
        if (!saving) onClose();
      }}
      size="lg"
      footer={
        <>
          <Button type="submit" form="apartment-form" disabled={saving}>
            {saving ? 'جاري الحفظ…' : isEdit ? 'حفظ التعديلات' : 'إضافة الشقة'}
          </Button>
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            إلغاء
          </Button>
        </>
      }
    >
      <form
        id="apartment-form"
        className="form-grid grid grid-cols-1 gap-4 sm:grid-cols-2"
        noValidate
        onSubmit={handleSubmit}
      >
        {errorList.length > 0 ? (
          <div className="col-span-full">
            <FormErrorSummary errors={errorList} />
          </div>
        ) : null}

        <FormField id="apartment-name" label="اسم الشقة" required error={errors.name}>
          <Input
            id="apartment-name"
            type="text"
            value={draft.name}
            maxLength={120}
            disabled={saving}
            placeholder="مثال: شقة الياسمين"
            onChange={(event) => updateField('name', event.target.value)}
            aria-invalid={errors.name ? true : undefined}
          />
        </FormField>

        <FormField id="apartment-city" label="المدينة" required error={errors.city}>
          <Input
            id="apartment-city"
            type="text"
            value={draft.city}
            maxLength={80}
            disabled={saving}
            onChange={(event) => updateField('city', event.target.value)}
            aria-invalid={errors.city ? true : undefined}
          />
        </FormField>

        <FormField id="apartment-district" label="الحي" error={errors.district}>
          <Input
            id="apartment-district"
            type="text"
            value={draft.district}
            maxLength={80}
            disabled={saving}
            placeholder="مثال: حي الياسمين"
            onChange={(event) => updateField('district', event.target.value)}
            aria-invalid={errors.district ? true : undefined}
          />
        </FormField>

        <FormField
          id="apartment-pricePerNightSar"
          label="سعر الليلة (ر.س)"
          required
          error={errors.pricePerNightSar}
          hint={apartmentPriceHint(draft.pricePerNightSar)}
        >
          <Input
            id="apartment-pricePerNightSar"
            type="number"
            className="ltr"
            dir="ltr"
            inputMode="decimal"
            min={1}
            step="1"
            value={draft.pricePerNightSar}
            disabled={saving}
            placeholder="420"
            onChange={(event) => updateField('pricePerNightSar', event.target.value)}
            aria-invalid={errors.pricePerNightSar ? true : undefined}
          />
        </FormField>

        <FormField
          id="apartment-locationUrl"
          label="رابط الموقع (Google Maps)"
          required
          error={errors.locationUrl}
          className="sm:col-span-2"
        >
          <Input
            id="apartment-locationUrl"
            type="url"
            className="ltr"
            dir="ltr"
            inputMode="url"
            value={draft.locationUrl}
            disabled={saving}
            placeholder="https://maps.google.com/?q=..."
            onChange={(event) => updateField('locationUrl', event.target.value)}
            aria-invalid={errors.locationUrl ? true : undefined}
          />
        </FormField>

        <FormField id="apartment-maxGuests" label="أقصى عدد ضيوف" required error={errors.maxGuests}>
          <Input
            id="apartment-maxGuests"
            type="number"
            className="ltr"
            dir="ltr"
            inputMode="numeric"
            min={1}
            step="1"
            value={draft.maxGuests}
            disabled={saving}
            onChange={(event) => updateField('maxGuests', event.target.value)}
            aria-invalid={errors.maxGuests ? true : undefined}
          />
        </FormField>

        <FormField id="apartment-bedrooms" label="غرف النوم" required error={errors.bedrooms}>
          <Input
            id="apartment-bedrooms"
            type="number"
            className="ltr"
            dir="ltr"
            inputMode="numeric"
            min={0}
            step="1"
            value={draft.bedrooms}
            disabled={saving}
            onChange={(event) => updateField('bedrooms', event.target.value)}
            aria-invalid={errors.bedrooms ? true : undefined}
          />
        </FormField>

        <FormField id="apartment-bathrooms" label="الحمامات" required error={errors.bathrooms}>
          <Input
            id="apartment-bathrooms"
            type="number"
            className="ltr"
            dir="ltr"
            inputMode="numeric"
            min={0}
            step="1"
            value={draft.bathrooms}
            disabled={saving}
            onChange={(event) => updateField('bathrooms', event.target.value)}
            aria-invalid={errors.bathrooms ? true : undefined}
          />
        </FormField>

        <FormField id="apartment-notes" label="ملاحظات" error={errors.notes} className="sm:col-span-2">
          <Textarea
            id="apartment-notes"
            rows={2}
            value={draft.notes}
            maxLength={500}
            disabled={saving}
            onChange={(event) => updateField('notes', event.target.value)}
            aria-invalid={errors.notes ? true : undefined}
          />
        </FormField>

        <div className="flex flex-col gap-2 border-t pt-3 sm:col-span-2">
          <div className="min-w-0">
            <h3 className="font-heading text-sm font-semibold">تقويم الإتاحة</h3>
            <p className="card-subtitle mt-0.5 text-[11px] leading-5 text-muted-foreground">
              الأيام القادمة (30 يوماً). اضغط على أي يوم متاح لإغلاقه يدوياً، أو على يوم مغلق لفتحه.
              الأيام المحجوزة لا يمكن إغلاقها.
            </p>
          </div>
          <ApartmentCalendar
            apartmentId={apartment?.id ?? 'new-apartment'}
            bookings={calendarBookings}
            blockedDates={draft.blockedDates}
            today={today}
            days={30}
            editable
            onToggleBlocked={toggleBlocked}
          />
        </div>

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

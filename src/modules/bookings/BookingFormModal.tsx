import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useData } from '../../app/DataProvider';
import { useToast } from '../../app/ToastProvider';
import { FormErrorSummary, FormField } from '../../components/FormField';
import { Icon } from '../../components/Icon';
import { Modal } from '../../components/Modal';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { NativeSelect, NativeSelectOption } from '../../components/ui/native-select';
import { Textarea } from '../../components/ui/textarea';
import { toArabicErrorMessage } from '../../data/api/errors';
import { todayRiyadh } from '../../data/time';
import type { Apartment, Booking, Coordinator } from '../../data/types';
import { formatNights, formatSar } from '../../shared/format';
import {
  bookingErrorList,
  createEmptyBookingDraft,
  getBookingQuote,
  validateBookingDraft,
  type BookingDraft,
  type BookingErrors,
} from './bookingRules';

interface BookingFormModalProps {
  apartments: Apartment[];
  coordinators: Coordinator[];
  bookings: Booking[];
  onClose: () => void;
  onCreated?: (booking: Booking) => void;
  initialApartmentId?: string;
  initialCheckIn?: string;
}

const FIELD_ORDER: Array<keyof BookingDraft> = [
  'guestName',
  'guestPhone',
  'apartmentId',
  'status',
  'checkIn',
  'checkOut',
  'coordinatorId',
  'notes',
];

export function BookingFormModal({
  apartments,
  coordinators,
  bookings,
  onClose,
  onCreated,
  initialApartmentId,
  initialCheckIn,
}: BookingFormModalProps) {
  const { repositories, invalidate } = useData();
  const { toast } = useToast();
  const today = todayRiyadh();
  const [draft, setDraft] = useState<BookingDraft>(() => ({
    ...createEmptyBookingDraft(initialApartmentId ?? apartments[0]?.id ?? ''),
    checkIn: initialCheckIn ?? '',
  }));
  const [errors, setErrors] = useState<BookingErrors>({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const apartment = useMemo(
    () => apartments.find((item) => item.id === draft.apartmentId) ?? null,
    [apartments, draft.apartmentId],
  );
  const quote = useMemo(
    () => getBookingQuote(apartment, draft.checkIn, draft.checkOut),
    [apartment, draft.checkIn, draft.checkOut],
  );
  const errorList = useMemo(() => bookingErrorList(errors), [errors]);

  function updateField<K extends keyof BookingDraft>(field: K, value: BookingDraft[K]) {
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) return;
    const nextErrors = validateBookingDraft(draft, {
      apartments,
      bookings,
      today,
    });
    setErrors(nextErrors);
    const messages = bookingErrorList(nextErrors);
    if (messages.length > 0) {
      const first = FIELD_ORDER.find((field) => nextErrors[field]);
      if (first) document.getElementById(`booking-${first}`)?.focus();
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setSubmitError('');
    try {
      const created = await repositories.bookings.create({
        guestName: draft.guestName.trim(),
        guestPhone: draft.guestPhone.trim(),
        apartmentId: draft.apartmentId,
        checkIn: draft.checkIn,
        checkOut: draft.checkOut,
        coordinatorId: draft.coordinatorId || null,
        notes: draft.notes.trim(),
        source: 'manual',
        status: draft.status,
      });
      toast(
        created.status === 'confirmed'
          ? `تم إنشاء الحجز ${created.reference} مؤكداً.`
          : `تم إنشاء الحجز ${created.reference} بانتظار تأكيد الدفع.`,
      );
      invalidate();
      onCreated?.(created);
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
      title="حجز جديد"
      onClose={() => {
        if (!saving) onClose();
      }}
      size="md"
      footer={
        <>
          <Button type="submit" form="booking-form" disabled={saving}>
            {saving ? 'جاري الحفظ…' : 'حفظ الحجز'}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={saving}
          >
            إلغاء
          </Button>
        </>
      }
    >
      <form id="booking-form" className="form-grid grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate onSubmit={handleSubmit}>
        {errorList.length > 0 ? (
          <div className="col-span-full">
            <FormErrorSummary errors={errorList} />
          </div>
        ) : null}

        <FormField id="booking-guestName" label="اسم الضيف" required error={errors.guestName}>
          <Input
            id="booking-guestName"
            type="text"
            value={draft.guestName}
            maxLength={120}
            disabled={saving}
            autoComplete="name"
            placeholder="مثال: خالد الشمري"
            onChange={(event) => updateField('guestName', event.target.value)}
            aria-invalid={errors.guestName ? true : undefined}
            aria-describedby={errors.guestName ? 'booking-guestName-error' : undefined}
          />
        </FormField>

        <FormField id="booking-guestPhone" label="رقم جوال الضيف" required error={errors.guestPhone}>
          <Input
            id="booking-guestPhone"
            type="tel"
            className="ltr"
            dir="ltr"
            value={draft.guestPhone}
            maxLength={20}
            disabled={saving}
            inputMode="tel"
            autoComplete="tel"
            placeholder="05xxxxxxxx"
            onChange={(event) => updateField('guestPhone', event.target.value)}
            aria-invalid={errors.guestPhone ? true : undefined}
            aria-describedby={errors.guestPhone ? 'booking-guestPhone-error' : undefined}
          />
        </FormField>

        <FormField
          id="booking-apartmentId"
          label="الشقة"
          required
          error={errors.apartmentId}
          className="sm:col-span-2"
        >
          <NativeSelect
            id="booking-apartmentId"
            className="w-full"
            value={draft.apartmentId}
            disabled={saving || apartments.length === 0}
            onChange={(event) => updateField('apartmentId', event.target.value)}
            aria-invalid={errors.apartmentId ? true : undefined}
          >
            <NativeSelectOption value="">اختر الشقة</NativeSelectOption>
            {apartments.map((item) => (
              <NativeSelectOption key={item.id} value={item.id}>
                {item.name} — {formatSar(item.pricePerNightSar)} / ليلة
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </FormField>

        <FormField
          id="booking-status"
          label="حالة الحجز عند الإنشاء"
          error={errors.status}
          hint="الافتراضي بانتظار الدفع. اختر «مؤكد فوراً» فقط عند استلام الدفع يدوياً."
          className="sm:col-span-2"
        >
          <NativeSelect
            id="booking-status"
            className="w-full"
            value={draft.status}
            disabled={saving}
            onChange={(event) =>
              updateField(
                'status',
                event.target.value === 'confirmed' ? 'confirmed' : 'awaiting-payment',
              )
            }
            aria-invalid={errors.status ? true : undefined}
          >
            <NativeSelectOption value="awaiting-payment">
              بانتظار الدفع (افتراضي)
            </NativeSelectOption>
            <NativeSelectOption value="confirmed">
              مؤكد فوراً — دفع يدوي
            </NativeSelectOption>
          </NativeSelect>
        </FormField>

        <FormField
          id="booking-checkIn"
          label="تاريخ الوصول"
          required
          error={errors.checkIn}
          hint="بتوقيت الرياض"
        >
          <Input
            id="booking-checkIn"
            type="date"
            className="ltr"
            dir="ltr"
            min={today}
            value={draft.checkIn}
            disabled={saving}
            onChange={(event) => updateField('checkIn', event.target.value)}
            aria-invalid={errors.checkIn ? true : undefined}
            aria-describedby={errors.checkIn ? 'booking-checkIn-error' : undefined}
          />
        </FormField>

        <FormField
          id="booking-checkOut"
          label="تاريخ المغادرة"
          required
          error={errors.checkOut}
          hint="ليلة المغادرة غير محسوبة"
        >
          <Input
            id="booking-checkOut"
            type="date"
            className="ltr"
            dir="ltr"
            min={draft.checkIn || today}
            value={draft.checkOut}
            disabled={saving}
            onChange={(event) => updateField('checkOut', event.target.value)}
            aria-invalid={errors.checkOut ? true : undefined}
            aria-describedby={errors.checkOut ? 'booking-checkOut-error' : undefined}
          />
        </FormField>

        {quote.nights > 0 && apartment ? (
          <div
            className="booking-quote flex flex-wrap items-center justify-between gap-2 border border-border bg-muted/40 px-3.5 py-2.5 text-xs sm:col-span-2"
            aria-live="polite"
          >
            <span className="text-muted-foreground">
              {apartment.name} · {formatNights(quote.nights)}
            </span>
            <strong className="font-heading text-sm font-semibold">
              الإجمالي {formatSar(quote.totalSar)}
            </strong>
          </div>
        ) : null}

        <FormField id="booking-coordinatorId" label="المنسق" className="sm:col-span-2">
          <NativeSelect
            id="booking-coordinatorId"
            className="w-full"
            value={draft.coordinatorId}
            disabled={saving}
            onChange={(event) => updateField('coordinatorId', event.target.value)}
          >
            <NativeSelectOption value="">بدون منسق</NativeSelectOption>
            {coordinators.map((coordinator) => (
              <NativeSelectOption key={coordinator.id} value={coordinator.id}>
                {coordinator.name} — {coordinator.role}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </FormField>

        <FormField
          id="booking-notes"
          label="ملاحظات"
          hint="اختياري — الحد الأقصى 500 حرف."
          error={errors.notes}
          className="sm:col-span-2"
        >
          <Textarea
            id="booking-notes"
            rows={3}
            value={draft.notes}
            maxLength={500}
            disabled={saving}
            onChange={(event) => updateField('notes', event.target.value)}
            aria-invalid={errors.notes ? true : undefined}
          />
        </FormField>

        {submitError ? (
          <p className="col-span-full flex items-center gap-2 border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs font-medium text-destructive" role="alert">
            <Icon name="warning" size={16} className="shrink-0" />
            {submitError}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}

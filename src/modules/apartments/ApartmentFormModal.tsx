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
import { coordinatePinUrl } from '../../shared/validation';
import type { Apartment, Booking } from '../../data/types';
import { ApartmentCalendar } from './ApartmentCalendar';
import {
  APARTMENT_ENTRY_LIMITS,
  apartmentErrorList,
  apartmentPriceHint,
  createApartmentDraft,
  draftCoordinates,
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
  'latitude',
  'longitude',
  'pricePerNightSar',
  'maxGuests',
  'bedrooms',
  'bathrooms',
  'notes',
  'unitNumber',
  'buildingOrFloor',
  'entryMethod',
  'accessCode',
  'parkingInstructions',
  'wifiNetworkName',
  'wifiPassword',
  'additionalEntryInstructions',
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
  const coordinates = useMemo(() => draftCoordinates(draft), [draft]);
  const pinUrl = coordinatePinUrl(coordinates.latitude, coordinates.longitude);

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
        className="form-grid apartment-form grid grid-cols-1 gap-4 lg:grid-cols-2"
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
          error={errors.locationUrl}
          hint="اختياري — يظهر كرابط موقع للشقة عند غياب الإحداثيات."
          className="lg:col-span-2"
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

        <FormField
          id="apartment-latitude"
          label="خط العرض (Latitude)"
          error={errors.latitude}
          hint="اختياري — مع خط الطول يعرض دبوس الموقع."
        >
          <Input
            id="apartment-latitude"
            type="number"
            className="ltr"
            dir="ltr"
            inputMode="decimal"
            step="any"
            min={-90}
            max={90}
            value={draft.latitude}
            disabled={saving}
            autoComplete="off"
            onChange={(event) => updateField('latitude', event.target.value)}
            aria-invalid={errors.latitude ? true : undefined}
          />
        </FormField>

        <FormField
          id="apartment-longitude"
          label="خط الطول (Longitude)"
          error={errors.longitude}
          hint="اختياري — يجب إدخاله مع خط العرض."
        >
          <Input
            id="apartment-longitude"
            type="number"
            className="ltr"
            dir="ltr"
            inputMode="decimal"
            step="any"
            min={-180}
            max={180}
            value={draft.longitude}
            disabled={saving}
            autoComplete="off"
            onChange={(event) => updateField('longitude', event.target.value)}
            aria-invalid={errors.longitude ? true : undefined}
          />
        </FormField>

        {pinUrl ? (
          <div
            className="flex flex-wrap items-center justify-between gap-2 border border-border bg-muted/40 px-3 py-2 text-[11px] lg:col-span-2"
            data-testid="apartment-pin-preview"
          >
            <span className="text-muted-foreground" dir="ltr">
              {coordinates.latitude}, {coordinates.longitude}
            </span>
            <a
              href={pinUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="font-semibold text-foreground underline-offset-4 hover:underline"
              aria-label={`فتح دبوس ${draft.name || 'الشقة'} على الخريطة`}
            >
              فتح الدبوس على الخريطة
            </a>
          </div>
        ) : null}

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

        <FormField id="apartment-notes" label="ملاحظات" error={errors.notes} className="lg:col-span-2">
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

        <div className="flex flex-col gap-1 border-t pt-4 lg:col-span-2">
          <h3 className="font-heading text-sm font-semibold">تفاصيل الدخول</h3>
          <p className="card-subtitle text-[11px] leading-5 text-muted-foreground">
            تُرسل تفاصيل الدخول للضيف بعد تأكيد الحجز فقط.
          </p>
        </div>

        <FormField id="apartment-unitNumber" label="رقم الوحدة" error={errors.unitNumber}>
          <Input
            id="apartment-unitNumber"
            type="text"
            value={draft.unitNumber}
            maxLength={APARTMENT_ENTRY_LIMITS.unitNumber}
            disabled={saving}
            autoComplete="off"
            onChange={(event) => updateField('unitNumber', event.target.value)}
            aria-invalid={errors.unitNumber ? true : undefined}
          />
        </FormField>

        <FormField
          id="apartment-buildingOrFloor"
          label="المبنى أو الدور"
          error={errors.buildingOrFloor}
        >
          <Input
            id="apartment-buildingOrFloor"
            type="text"
            value={draft.buildingOrFloor}
            maxLength={APARTMENT_ENTRY_LIMITS.buildingOrFloor}
            disabled={saving}
            autoComplete="off"
            onChange={(event) => updateField('buildingOrFloor', event.target.value)}
            aria-invalid={errors.buildingOrFloor ? true : undefined}
          />
        </FormField>

        <FormField
          id="apartment-entryMethod"
          label="طريقة الدخول"
          error={errors.entryMethod}
          className="lg:col-span-2"
        >
          <Textarea
            id="apartment-entryMethod"
            rows={2}
            value={draft.entryMethod}
            maxLength={APARTMENT_ENTRY_LIMITS.entryMethod}
            disabled={saving}
            onChange={(event) => updateField('entryMethod', event.target.value)}
            aria-invalid={errors.entryMethod ? true : undefined}
          />
        </FormField>

        <FormField id="apartment-accessCode" label="رمز الدخول" error={errors.accessCode}>
          <Input
            id="apartment-accessCode"
            type="text"
            className="ltr"
            dir="ltr"
            value={draft.accessCode}
            maxLength={APARTMENT_ENTRY_LIMITS.accessCode}
            disabled={saving}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            onChange={(event) => updateField('accessCode', event.target.value)}
            aria-invalid={errors.accessCode ? true : undefined}
          />
        </FormField>

        <FormField
          id="apartment-parkingInstructions"
          label="الموقف"
          error={errors.parkingInstructions}
        >
          <Textarea
            id="apartment-parkingInstructions"
            rows={2}
            value={draft.parkingInstructions}
            maxLength={APARTMENT_ENTRY_LIMITS.parkingInstructions}
            disabled={saving}
            onChange={(event) => updateField('parkingInstructions', event.target.value)}
            aria-invalid={errors.parkingInstructions ? true : undefined}
          />
        </FormField>

        <FormField
          id="apartment-wifiNetworkName"
          label="اسم شبكة الواي فاي"
          error={errors.wifiNetworkName}
        >
          <Input
            id="apartment-wifiNetworkName"
            type="text"
            value={draft.wifiNetworkName}
            maxLength={APARTMENT_ENTRY_LIMITS.wifiNetworkName}
            disabled={saving}
            autoComplete="off"
            onChange={(event) => updateField('wifiNetworkName', event.target.value)}
            aria-invalid={errors.wifiNetworkName ? true : undefined}
          />
        </FormField>

        <FormField
          id="apartment-wifiPassword"
          label="كلمة مرور الواي فاي"
          error={errors.wifiPassword}
        >
          <Input
            id="apartment-wifiPassword"
            type="text"
            className="ltr"
            dir="ltr"
            value={draft.wifiPassword}
            maxLength={APARTMENT_ENTRY_LIMITS.wifiPassword}
            disabled={saving}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            onChange={(event) => updateField('wifiPassword', event.target.value)}
            aria-invalid={errors.wifiPassword ? true : undefined}
          />
        </FormField>

        <FormField
          id="apartment-additionalEntryInstructions"
          label="تعليمات إضافية"
          error={errors.additionalEntryInstructions}
          className="lg:col-span-2"
        >
          <Textarea
            id="apartment-additionalEntryInstructions"
            rows={2}
            value={draft.additionalEntryInstructions}
            maxLength={APARTMENT_ENTRY_LIMITS.additionalEntryInstructions}
            disabled={saving}
            onChange={(event) => updateField('additionalEntryInstructions', event.target.value)}
            aria-invalid={errors.additionalEntryInstructions ? true : undefined}
          />
        </FormField>

        <div className="flex flex-col gap-2 border-t pt-3 lg:col-span-2">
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

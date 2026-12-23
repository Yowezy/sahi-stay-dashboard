import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  RiExternalLinkLine,
  RiErrorWarningLine,
} from '@remixicon/react';
import { useData } from '../../app/DataProvider';
import { useRepoQuery } from '../../app/useRepoQuery';
import { useToast } from '../../app/ToastProvider';
import { EmptyState, ErrorState, LoadingState } from '../../components/EmptyState';
import { FormErrorSummary, FormField } from '../../components/FormField';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import { OWNER_ONLY_TITLE, ReadOnlyNotice } from '../../components/ReadOnlyNotice';
import { Alert, AlertDescription } from '../../components/ui/alert';
import { Badge } from '../../components/ui/badge';
import { Button, buttonVariants } from '../../components/ui/button';
import { Card, CardContent, CardHeader } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Switch } from '../../components/ui/switch';
import { Textarea } from '../../components/ui/textarea';
import { isApiError, toArabicErrorMessage } from '../../data/api/errors';
import { WHATSAPP_STATUS_LABELS } from '../../shared/labels';
import { formatTimeAr } from '../../shared/format';
import { isValidGoogleMapsUrl, isValidPhoneNumber, samePhoneNumber } from '../../shared/validation';
import { cn } from '@/lib/utils';
import {
  MAPS_URL_REQUIRED_MESSAGE,
  missingTransferFields,
  settingsErrorList,
  TRANSFER_FIELD_LABELS,
  toSettingsDraft,
  validateSettingsDraft,
  type SettingsErrors,
  type SettingsFormDraft,
} from './settingsValidation';

const FIELD_IDS: Record<keyof SettingsFormDraft, string> = {
  stayName: 'settings-stay-name',
  city: 'settings-city',
  location: 'settings-location',
  mapsUrl: 'settings-maps-url',
  description: 'settings-description',
  supportPhone: 'settings-support-phone',
  alertPhone: 'settings-owner-alert-number',
  checkInTime: 'settings-check-in-time',
  checkOutTime: 'settings-check-out-time',
  paymentInstructions: 'settings-payment-instructions',
  bankName: 'settings-bank-name',
  accountName: 'settings-account-name',
  iban: 'settings-iban',
  staffHandoffEnabled: 'settings-staff-handoff',
};

export function SettingsPage() {
  const { repositories, invalidate } = useData();
  const { toast } = useToast();
  const [draft, setDraft] = useState<SettingsFormDraft | null>(null);
  const [baseline, setBaseline] = useState<SettingsFormDraft | null>(null);
  const [errors, setErrors] = useState<SettingsErrors>({});
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const canEdit = repositories.capabilities.editSettings;
  const { data, loading, error, errorMessage } = useRepoQuery(
    () => repositories.settings.get().then((settings) => ({ settings })),
    [],
  );

  const settings = data?.settings ?? null;

  useEffect(() => {
    if (!settings) return;
    const next = toSettingsDraft(settings);
    setDraft(next);
    setBaseline(next);
    setErrors({});
  }, [settings]);

  const errorList = useMemo(() => settingsErrorList(errors), [errors]);
  const missingTransfer = useMemo(
    () => (draft ? missingTransferFields(draft) : []),
    [draft],
  );
  const alertMatchesBusiness = Boolean(
    draft &&
      settings &&
      samePhoneNumber(
        draft.alertPhone.trim() || settings.ownerPhone || settings.ownerAlertNumber,
        settings.whatsappNumber,
      ),
  );
  const dirty = Boolean(draft && baseline && JSON.stringify(draft) !== JSON.stringify(baseline));
  const fieldsDisabled = !canEdit || saving;

  function clearError(field: keyof SettingsFormDraft) {
    setErrors((previous) => {
      if (!(field in previous)) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  function updateField<K extends keyof SettingsFormDraft>(field: K, value: SettingsFormDraft[K]) {
    if (!canEdit) return;
    setDraft((previous) => (previous ? { ...previous, [field]: value } : previous));
    clearError(field);
  }

  function handleReset() {
    if (!baseline || !canEdit) return;
    setDraft(baseline);
    setErrors({});
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || !canEdit || savingRef.current) return;
    const nextErrors = validateSettingsDraft(draft);
    setErrors(nextErrors);
    const messages = settingsErrorList(nextErrors);
    if (messages.length > 0) {
      const firstKey = (Object.keys(nextErrors) as Array<keyof SettingsErrors>).find(
        (key) => key !== 'form' && nextErrors[key],
      );
      if (firstKey && firstKey !== 'form') {
        document.getElementById(FIELD_IDS[firstKey])?.focus();
      }
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const updated = await repositories.settings.update(draft);
      const next = toSettingsDraft(updated);
      setDraft(next);
      setBaseline(next);
      setErrors({});
      toast('تم حفظ إعدادات المنشأة. التعديلات مباشرة الآن للبوت.');
      invalidate();
    } catch (caught) {
      const message = toArabicErrorMessage(caught);
      if (isApiError(caught) && caught.code === 'maps_url_required') {
        setErrors({ mapsUrl: MAPS_URL_REQUIRED_MESSAGE });
      } else if (isApiError(caught) && caught.code === 'invalid_maps_url') {
        setErrors({ mapsUrl: message });
      } else if (isApiError(caught) && caught.code === 'invalid_name') {
        setErrors({ stayName: message });
      } else if (isApiError(caught) && caught.code === 'invalid_time') {
        setErrors({ checkInTime: message, checkOutTime: message });
      } else if (isApiError(caught) && caught.code === 'invalid_phone') {
        if (draft.supportPhone.trim() && !isValidPhoneNumber(draft.supportPhone)) {
          setErrors({ supportPhone: message });
        } else {
          setErrors({ alertPhone: message });
        }
      } else if (isApiError(caught) && caught.code === 'invalid_bank_name') {
        setErrors({ bankName: message });
      } else if (isApiError(caught) && caught.code === 'invalid_account_name') {
        setErrors({ accountName: message });
      } else if (isApiError(caught) && caught.code === 'invalid_iban') {
        setErrors({ iban: message });
      } else {
        setErrors((previous) => ({ ...previous, form: message }));
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <div className="page flex flex-col gap-5">
      <PageHeader
        eyebrow="إعداد المنشأة"
        title="الإعدادات"
        description="بيانات المنشأة وموقعها وأوقات الدخول والخروج وتعليمات الدفع، مع حالة اتصال واتساب."
      />

      {!canEdit ? <ReadOnlyNotice /> : null}

      {loading && !settings ? (
        <LoadingState />
      ) : error || !settings || !draft ? (
        <ErrorState onRetry={() => invalidate()} message={errorMessage ?? undefined} />
      ) : (
        <>
          <section className="whatsapp-panel" aria-label="حالة اتصال واتساب">
            <Card className="gap-4 border-0 bg-primary py-5 text-primary-foreground ring-0">
              <CardHeader className="wa-panel-head flex flex-row flex-wrap items-start justify-between gap-3 px-5">
                <div className="min-w-0">
                  <p className="wa-eyebrow flex items-center gap-2 text-[11px] font-semibold text-[var(--brand-lime)]">
                    <Icon name="whatsapp" size={15} />
                    تكامل واتساب
                  </p>
                  <h2 className="wa-title mt-1 font-heading text-lg font-bold">
                    قناة الحجوزات والردود التلقائية
                  </h2>
                </div>
                <span className="wa-status inline-flex items-center gap-1.5 border border-[var(--brand-lime)]/35 bg-[var(--brand-lime)]/15 px-2.5 py-1 text-[11px] font-semibold text-[var(--brand-lime)]">
                  <span className="wa-dot size-1.5 bg-[var(--brand-lime)]" aria-hidden="true" />
                  {WHATSAPP_STATUS_LABELS[settings.whatsappStatus]}
                </span>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 px-5">
                <dl className="wa-grid grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="wa-cell border border-primary-foreground/12 bg-primary-foreground/5 p-3">
                    <dt className="text-[10px] text-primary-foreground/60">رقم جوال تنبيهات المالك</dt>
                    <dd className="mt-1 text-sm font-semibold" dir="ltr">
                      {settings.ownerAlertNumber || 'غير محدد'}
                    </dd>
                  </div>
                  <div className="wa-cell border border-primary-foreground/12 bg-primary-foreground/5 p-3">
                    <dt className="text-[10px] text-primary-foreground/60">رقم واتساب المنشأة</dt>
                    <dd
                      className="mt-1 text-sm font-semibold"
                      dir={settings.whatsappNumber ? 'ltr' : undefined}
                    >
                      {settings.whatsappNumber || 'غير مربوط'}
                    </dd>
                  </div>
                </dl>
                <p className="wa-note text-[11px] leading-5 text-primary-foreground/60">
                  رقم واتساب وحالة الربط للعرض فقط؛ تُدار من خدمة واتساب. رقم تنبيهات المالك
                  يمكن تعديله من نموذج الإعدادات أدناه. لإدارة الربط افتح صفحة{' '}
                  <a
                    href="#/connect-whatsapp"
                    className="font-semibold text-[var(--brand-lime)] underline-offset-4 hover:underline"
                  >
                    ربط واتساب
                  </a>
                  .
                </p>
              </CardContent>
            </Card>
          </section>

          <form className="settings-form flex flex-col gap-4" noValidate onSubmit={handleSubmit}>
            <Card className="form-card gap-3 py-4">
              <CardHeader className="form-card-head px-4">
                <h2 className="card-title font-heading text-sm font-semibold">
                  بيانات المنشأة والموقع
                </h2>
                <p className="card-subtitle mt-0.5 text-[11px] leading-5 text-muted-foreground">
                  تظهر هذه البيانات في ردود البوت ومساعدة الضيوف على الوصول للشقق.
                </p>
              </CardHeader>
              <CardContent className="px-4">
                <div className="form-grid grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {errorList.length > 0 ? (
                    <div className="col-span-full">
                      <FormErrorSummary errors={errorList} />
                    </div>
                  ) : null}

                  <FormField
                    id="settings-stay-name"
                    label="اسم المنشأة"
                    required
                    error={errors.stayName}
                  >
                    <Input
                      id="settings-stay-name"
                      type="text"
                      value={draft.stayName}
                      maxLength={120}
                      disabled={fieldsDisabled}
                      onChange={(event) => updateField('stayName', event.target.value)}
                      autoComplete="organization"
                      placeholder="مثال: صاحي للشقق"
                      aria-invalid={errors.stayName ? true : undefined}
                      aria-describedby={errors.stayName ? 'settings-stay-name-error' : undefined}
                    />
                  </FormField>

                  <FormField id="settings-city" label="المدينة" required error={errors.city}>
                    <Input
                      id="settings-city"
                      type="text"
                      value={draft.city}
                      maxLength={80}
                      disabled={fieldsDisabled}
                      onChange={(event) => updateField('city', event.target.value)}
                      autoComplete="address-level2"
                      aria-invalid={errors.city ? true : undefined}
                      aria-describedby={errors.city ? 'settings-city-error' : undefined}
                    />
                  </FormField>

                  <FormField
                    id="settings-location"
                    label="الحي والموقع"
                    required
                    error={errors.location}
                    className="sm:col-span-2"
                  >
                    <Input
                      id="settings-location"
                      type="text"
                      value={draft.location}
                      maxLength={120}
                      disabled={fieldsDisabled}
                      onChange={(event) => updateField('location', event.target.value)}
                      placeholder="مثال: حي الياسمين، طريق أنس بن مالك"
                      autoComplete="street-address"
                      aria-invalid={errors.location ? true : undefined}
                      aria-describedby={errors.location ? 'settings-location-error' : undefined}
                    />
                  </FormField>

                  <div className="sm:col-span-2">
                    {settings.mapsUrl.trim() === '' ? (
                      <Alert
                        className="maps-required-warning mb-3 border-amber-200 bg-amber-50 text-amber-950"
                        role="alert"
                      >
                        <RiErrorWarningLine className="size-4" />
                        <AlertDescription className="text-current">
                          رابط الموقع ناقص — أضفه عشان يقدر البوت يرسل موقع المنشأة
                        </AlertDescription>
                      </Alert>
                    ) : null}
                    <FormField
                      id="settings-maps-url"
                      label="رابط Google Maps"
                      required
                      error={errors.mapsUrl}
                      hint="رابط خرائط Google إلزامي — الضيف يحتاجه للوصول"
                    >
                      <div className="maps-input-row flex flex-col gap-2 sm:flex-row sm:items-center">
                        <Input
                          id="settings-maps-url"
                          type="url"
                          className="ltr"
                          dir="ltr"
                          value={draft.mapsUrl}
                          disabled={fieldsDisabled}
                          onChange={(event) => updateField('mapsUrl', event.target.value)}
                          placeholder="https://maps.google.com/..."
                          inputMode="url"
                          autoComplete="url"
                          aria-invalid={errors.mapsUrl ? true : undefined}
                          aria-describedby={
                            errors.mapsUrl
                              ? 'settings-maps-url-error settings-maps-url-hint'
                              : 'settings-maps-url-hint'
                          }
                        />
                        {isValidGoogleMapsUrl(draft.mapsUrl) ? (
                          <a
                            className={cn(
                              buttonVariants({ variant: 'outline', size: 'sm' }),
                              'maps-open shrink-0 no-underline',
                            )}
                            href={draft.mapsUrl.trim()}
                            target="_blank"
                            rel="noreferrer noopener"
                          >
                            <RiExternalLinkLine className="size-3.5" aria-hidden="true" />
                            فتح الرابط
                          </a>
                        ) : null}
                      </div>
                    </FormField>
                  </div>

                  <FormField
                    id="settings-description"
                    label="وصف المنشأة"
                    error={errors.description}
                    hint="اختياري — يظهر في الترحيب ورسائل البوت. الحد 500 حرف."
                    className="sm:col-span-2"
                  >
                    <Textarea
                      id="settings-description"
                      rows={3}
                      value={draft.description}
                      maxLength={500}
                      disabled={fieldsDisabled}
                      onChange={(event) => updateField('description', event.target.value)}
                      aria-invalid={errors.description ? true : undefined}
                    />
                  </FormField>
                </div>
              </CardContent>
            </Card>

            <Card className="form-card gap-3 py-4">
              <CardHeader className="form-card-head px-4">
                <h2 className="card-title font-heading text-sm font-semibold">
                  أوقات الدخول والخروج والتواصل
                </h2>
                <p className="card-subtitle mt-0.5 text-[11px] leading-5 text-muted-foreground">
                  تظهر للضيوف في رسالة تأكيد الحجز وتعليمات الوصول. كل الأوقات بتوقيت الرياض.
                </p>
              </CardHeader>
              <CardContent className="px-4">
                <div className="form-grid grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField
                    id="settings-check-in-time"
                    label="وقت الدخول"
                    required
                    error={errors.checkInTime}
                    hint="بتوقيت الرياض (Asia/Riyadh)، صيغة 24 ساعة."
                  >
                    <Input
                      id="settings-check-in-time"
                      type="time"
                      className="ltr"
                      dir="ltr"
                      value={draft.checkInTime}
                      disabled={fieldsDisabled}
                      onChange={(event) => updateField('checkInTime', event.target.value)}
                      aria-invalid={errors.checkInTime ? true : undefined}
                      aria-describedby={
                        errors.checkInTime
                          ? 'settings-check-in-time-error settings-check-in-time-hint'
                          : 'settings-check-in-time-hint'
                      }
                    />
                  </FormField>

                  <FormField
                    id="settings-check-out-time"
                    label="وقت الخروج"
                    required
                    error={errors.checkOutTime}
                    hint="بتوقيت الرياض (Asia/Riyadh)، صيغة 24 ساعة."
                  >
                    <Input
                      id="settings-check-out-time"
                      type="time"
                      className="ltr"
                      dir="ltr"
                      value={draft.checkOutTime}
                      disabled={fieldsDisabled}
                      onChange={(event) => updateField('checkOutTime', event.target.value)}
                      aria-invalid={errors.checkOutTime ? true : undefined}
                      aria-describedby={
                        errors.checkOutTime
                          ? 'settings-check-out-time-error settings-check-out-time-hint'
                          : 'settings-check-out-time-hint'
                      }
                    />
                  </FormField>

                  <FormField
                    id="settings-support-phone"
                    label="رقم التواصل مع الضيوف"
                    error={errors.supportPhone}
                    hint="اختياري — يظهر للضيوف للتواصل عند الحاجة."
                  >
                    <Input
                      id="settings-support-phone"
                      type="tel"
                      className="ltr"
                      dir="ltr"
                      value={draft.supportPhone}
                      maxLength={20}
                      disabled={fieldsDisabled}
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="05xxxxxxxx"
                      onChange={(event) => updateField('supportPhone', event.target.value)}
                      aria-invalid={errors.supportPhone ? true : undefined}
                      aria-describedby={
                        errors.supportPhone
                          ? 'settings-support-phone-error settings-support-phone-hint'
                          : 'settings-support-phone-hint'
                      }
                    />
                  </FormField>

                  <FormField
                    id="settings-owner-alert-number"
                    label="رقم جوال تنبيهات المالك"
                    error={errors.alertPhone}
                    hint={
                      settings.alertPhoneConfigured
                        ? 'رقم مخصص لتنبيهات المالك. اتركه فارغاً للرجوع إلى الرقم الاحتياطي.'
                        : 'يستخدم حالياً الرقم الاحتياطي للمالك. احفظ رقماً مخصصاً للتنبيهات.'
                    }
                  >
                    <Input
                      id="settings-owner-alert-number"
                      type="tel"
                      className="ltr"
                      dir="ltr"
                      value={draft.alertPhone}
                      maxLength={20}
                      disabled={fieldsDisabled}
                      inputMode="tel"
                      autoComplete="off"
                      placeholder="05xxxxxxxx"
                      onChange={(event) => updateField('alertPhone', event.target.value)}
                      aria-invalid={errors.alertPhone ? true : undefined}
                      aria-describedby={
                        errors.alertPhone
                          ? 'settings-owner-alert-number-error settings-owner-alert-number-hint'
                          : 'settings-owner-alert-number-hint'
                      }
                    />
                  </FormField>
                </div>
                {!settings.alertPhoneConfigured ? (
                  <p className="mt-3 border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11px] leading-5 text-amber-950">
                    تنبيه: لا يوجد رقم مخصص لتنبيهات المالك حالياً؛ التنبيهات قد تستخدم رقم
                    المالك الاحتياطي.
                  </p>
                ) : null}
                {alertMatchesBusiness && settings.whatsappNumber ? (
                  <Alert
                    className="mt-3 border-amber-200 bg-amber-50 text-amber-950"
                    role="alert"
                  >
                    <RiErrorWarningLine className="size-4" />
                    <AlertDescription className="text-current">
                      رقم جوال تنبيهات المالك مطابق لرقم واتساب المنشأة. اختر رقماً مختلفاً حتى
                      لا تختلط تنبيهات المالك برسائل الضيوف.
                    </AlertDescription>
                  </Alert>
                ) : null}
              </CardContent>
            </Card>

            <Card className="form-card gap-3 py-4">
              <CardHeader className="form-card-head px-4">
                <h2 className="card-title font-heading text-sm font-semibold">
                  التحويل لموظف
                </h2>
                <p className="card-subtitle mt-0.5 text-[11px] leading-5 text-muted-foreground">
                  عند التفعيل تتحول محادثة الضيف إلى موظف بدل ردود البوت التلقائية.
                </p>
              </CardHeader>
              <CardContent className="px-4">
                <div className="flex items-center justify-between gap-4 border border-border px-3 py-2.5">
                  <Label htmlFor="settings-staff-handoff" className="text-xs font-medium">
                    التحويل لموظف
                  </Label>
                  <Switch
                    id="settings-staff-handoff"
                    checked={draft.staffHandoffEnabled}
                    onCheckedChange={(checked) => updateField('staffHandoffEnabled', checked)}
                    disabled={fieldsDisabled}
                    aria-label="التحويل لموظف"
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="form-card gap-3 py-4">
              <CardHeader className="form-card-head px-4">
                <h2 className="card-title font-heading text-sm font-semibold">
                  تعليمات الدفع للضيوف
                </h2>
                <p className="card-subtitle mt-0.5 text-[11px] leading-5 text-muted-foreground">
                  تُرسل للضيف مع رسالة استلام الحجز. لا توجد بوابة دفع في اللوحة؛ التأكيد يدوي بعد
                  مراجعة إثبات التحويل.
                </p>
              </CardHeader>
              <CardContent className="px-4">
                <div className="form-grid grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {missingTransfer.length > 0 ? (
                    <Alert
                      className="col-span-full border-amber-200 bg-amber-50 text-amber-950"
                      role="alert"
                    >
                      <RiErrorWarningLine className="size-4" />
                      <AlertDescription className="text-current">
                        بيانات التحويل غير مكتملة: {missingTransfer.map((key) => TRANSFER_FIELD_LABELS[key]).join('، ')}.
                        أكملها ليستخدمها البوت في رسائل الدفع.
                      </AlertDescription>
                    </Alert>
                  ) : null}
                  <FormField
                    id="settings-payment-instructions"
                    label="تعليمات الدفع"
                    error={errors.paymentInstructions}
                    hint="نص حر متوافق مع الإصدارات السابقة. الحد 500 حرف، وبدون روابط."
                    className="sm:col-span-2"
                  >
                    <Textarea
                      id="settings-payment-instructions"
                      rows={4}
                      value={draft.paymentInstructions}
                      maxLength={500}
                      disabled={fieldsDisabled}
                      onChange={(event) =>
                        updateField('paymentInstructions', event.target.value)
                      }
                      aria-invalid={errors.paymentInstructions ? true : undefined}
                      aria-describedby={
                        errors.paymentInstructions
                          ? 'settings-payment-instructions-error settings-payment-instructions-hint'
                          : 'settings-payment-instructions-hint'
                      }
                    />
                  </FormField>
                  <FormField
                    id="settings-bank-name"
                    label="اسم البنك"
                    error={errors.bankName}
                  >
                    <Input
                      id="settings-bank-name"
                      type="text"
                      value={draft.bankName}
                      maxLength={120}
                      disabled={fieldsDisabled}
                      onChange={(event) => updateField('bankName', event.target.value)}
                      aria-invalid={errors.bankName ? true : undefined}
                    />
                  </FormField>
                  <FormField
                    id="settings-account-name"
                    label="اسم الحساب"
                    error={errors.accountName}
                  >
                    <Input
                      id="settings-account-name"
                      type="text"
                      value={draft.accountName}
                      maxLength={120}
                      disabled={fieldsDisabled}
                      onChange={(event) => updateField('accountName', event.target.value)}
                      aria-invalid={errors.accountName ? true : undefined}
                    />
                  </FormField>
                  <FormField
                    id="settings-iban"
                    label="رقم الآيبان (IBAN)"
                    error={errors.iban}
                    hint="اختياري — يُحفظ بدون مسافات وبأحرف كبيرة."
                    className="sm:col-span-2"
                  >
                    <Input
                      id="settings-iban"
                      type="text"
                      className="ltr"
                      dir="ltr"
                      value={draft.iban}
                      maxLength={42}
                      disabled={fieldsDisabled}
                      autoComplete="off"
                      spellCheck={false}
                      onChange={(event) => updateField('iban', event.target.value)}
                      aria-invalid={errors.iban ? true : undefined}
                      aria-describedby={
                        errors.iban ? 'settings-iban-error settings-iban-hint' : 'settings-iban-hint'
                      }
                    />
                  </FormField>
                </div>
              </CardContent>
            </Card>

            <div className="form-actions-bar flex flex-wrap items-center gap-2 border bg-card p-3">
              <Button
                type="submit"
                disabled={!canEdit || !dirty || saving}
                title={canEdit ? undefined : OWNER_ONLY_TITLE}
              >
                {saving ? 'جاري الحفظ…' : 'حفظ الإعدادات'}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleReset}
                disabled={!canEdit || !dirty || saving}
              >
                استعادة القيم المحفوظة
              </Button>
              <span className="action-note ms-auto text-[11px] text-muted-foreground">
                {!canEdit
                  ? 'حسابك للعرض فقط. التعديل متاح لصاحب الحساب.'
                  : dirty
                    ? 'عندك تغييرات غير محفوظة.'
                    : 'كل التغييرات محفوظة.'}
              </span>
            </div>
          </form>

          <section aria-label="ملخص أوقات الدخول والخروج">
            <Card className="py-3">
              <CardContent className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Icon name="clock" size={14} />
                  الدخول: <strong className="text-foreground">{formatTimeAr(settings.checkInTime)}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Icon name="clock" size={14} />
                  الخروج: <strong className="text-foreground">{formatTimeAr(settings.checkOutTime)}</strong>
                </span>
                <Badge variant="outline" className="h-auto text-[10px]">
                  {settings.city}
                </Badge>
              </CardContent>
            </Card>
          </section>
        </>
      )}

      {!loading && !error && !settings ? (
        <Card>
          <CardContent>
            <EmptyState
              icon="settings"
              title="ما فيه إعدادات"
              description="لم يتم العثور على بيانات إعدادات المنشأة."
            />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}


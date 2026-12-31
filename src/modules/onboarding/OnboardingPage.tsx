import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { LoadingState } from '../../components/EmptyState';
import { FormErrorSummary, FormField } from '../../components/FormField';
import { Icon } from '../../components/Icon';
import { Alert, AlertDescription, AlertTitle } from '../../components/ui/alert';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Separator } from '../../components/ui/separator';
import { toArabicErrorMessage } from '../../data/api/errors';
import {
  isOnboardingIncompleteError,
  type OnboardingStatus,
} from '../../data/repositories/OnboardingRepository';
import type { Repositories } from '../../data/repositories/Repositories';
import type { WhatsAppConnection } from '../../data/types';
import { formatSar, formatTimeAr } from '../../shared/format';
import { WHATSAPP_PHONE_MISMATCH_MESSAGE, WHATSAPP_STATUS_LABELS } from '../../shared/labels';
import { normalizeIban } from '../../shared/validation';
import {
  apartmentErrorList,
  createApartmentDraft,
  toApartmentInput,
  type ApartmentErrors,
  type ApartmentFormDraft,
} from '../apartments/apartmentValidation';
import { AuthScreen } from '../auth/AuthScreen';
import {
  settingsErrorList,
  toSettingsDraft,
  type SettingsErrors,
  type SettingsFormDraft,
} from '../settings/settingsValidation';
import { PairingQr } from '../whatsapp/PairingQr';
import { OnboardingStepper } from './OnboardingStepper';
import {
  firstIncompleteStep,
  missingCodesFromStatus,
  ONBOARDING_MISSING_LABELS,
  stepForMissingCode,
  validateOnboardingApartment,
  validateOnboardingSettings,
  type OnboardingStep,
} from './onboardingSteps';

const WHATSAPP_POLL_INTERVAL_MS = 4_000;
const WHATSAPP_LINKING_TIMEOUT_MS = 120_000;

const STEP_HEADINGS: Record<OnboardingStep, { title: string; description: string }> = {
  1: {
    title: 'بيانات الشقة',
    description:
      'أضف شقة واحدة على الأقل. تقدر تضيف باقي الشقق وتعدّل التفاصيل لاحقاً من اللوحة.',
  },
  2: {
    title: 'الدفع والتنبيهات',
    description:
      'بيانات التحويل اللي يرسلها البوت للضيف، ورقم الجوال اللي توصلك عليه تنبيهات الحجوزات.',
  },
  3: {
    title: 'ربط واتساب',
    description: 'اربط رقم واتساب المنشأة عشان يستقبل البوت رسائل الضيوف ويرد عليها.',
  },
  4: {
    title: 'المراجعة والتفعيل',
    description: 'راجع البيانات، وإذا كل شيء جاهز فعّل المنشأة وافتح لوحتك.',
  },
};

export interface OnboardingPageProps {
  repositories: Repositories;
  initialStatus: OnboardingStatus;
  /** Company name from account creation; fills the stay name when settings are blank. */
  companyName?: string;
  onActivated: (status: OnboardingStatus) => void;
  /** Owner skipped setup for now; saved data stays and the dashboard card resumes it. */
  onSkipped: (status: OnboardingStatus) => void;
  onLogout?: () => void;
}

export function OnboardingPage({
  repositories,
  initialStatus,
  companyName,
  onActivated,
  onSkipped,
  onLogout,
}: OnboardingPageProps) {
  const [status, setStatus] = useState<OnboardingStatus>(initialStatus);
  const [step, setStep] = useState<OnboardingStep>(() => firstIncompleteStep(initialStatus));
  const [locallyCompletedSteps, setLocallyCompletedSteps] = useState<ReadonlySet<OnboardingStep>>(
    () => new Set(),
  );
  const [prefillLoading, setPrefillLoading] = useState(true);
  const [prefillError, setPrefillError] = useState('');
  const [prefillTick, setPrefillTick] = useState(0);
  const [apartmentDraft, setApartmentDraft] = useState<ApartmentFormDraft | null>(null);
  const [apartmentId, setApartmentId] = useState<string | null>(null);
  const [apartmentCount, setApartmentCount] = useState(
    initialStatus.steps.apartment.apartmentCount,
  );
  const [apartmentErrors, setApartmentErrors] = useState<ApartmentErrors>({});
  const [settingsDraft, setSettingsDraft] = useState<SettingsFormDraft | null>(null);
  const [settingsErrors, setSettingsErrors] = useState<SettingsErrors>({});
  const [connection, setConnection] = useState<WhatsAppConnection | null>(null);
  const [whatsappError, setWhatsappError] = useState('');
  const [requestingQr, setRequestingQr] = useState(false);
  const [linkMethod, setLinkMethod] = useState<'qr' | 'pairing'>('qr');
  const [pairingPhone, setPairingPhone] = useState('');
  const [pairingCode, setPairingCode] = useState('');
  const [requestingPairing, setRequestingPairing] = useState(false);
  const [linkingTimedOut, setLinkingTimedOut] = useState(false);
  const [linkingAttempt, setLinkingAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const [notice, setNotice] = useState('');
  const [formError, setFormError] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isFirstStepRender = useRef(true);
  const previousWhatsappStatus = useRef<string | null>(null);
  const busyRef = useRef(false);

  const completedSteps = useMemo(() => {
    const done = new Set<OnboardingStep>(locallyCompletedSteps);
    if (status.steps.apartment.done) done.add(1);
    if (status.steps.payment.done) done.add(2);
    if (status.steps.whatsapp.done || connection?.status === 'connected') done.add(3);
    return done;
  }, [connection?.status, locallyCompletedSteps, status]);

  const effectiveMissing = useMemo(
    () =>
      missingCodesFromStatus(status).filter(
        (code) => !completedSteps.has(stepForMissingCode(code)),
      ),
    [completedSteps, status],
  );

  const markStepCompleted = useCallback((completedStep: OnboardingStep) => {
    setLocallyCompletedSteps((previous) => {
      if (previous.has(completedStep)) return previous;
      const next = new Set(previous);
      next.add(completedStep);
      return next;
    });
  }, []);

  const refreshStatus = useCallback(async (): Promise<OnboardingStatus | null> => {
    try {
      const next = await repositories.onboarding.get();
      setStatus(next);
      setApartmentCount((previous) =>
        Math.max(previous, next.steps.apartment.apartmentCount),
      );
      return next;
    } catch {
      // Best effort only: the activate call remains the server-side authority.
      return null;
    }
  }, [repositories]);

  useEffect(() => {
    let cancelled = false;
    setPrefillLoading(true);
    setPrefillError('');
    Promise.all([repositories.apartments.list(), repositories.settings.get()])
      .then(([apartments, settings]) => {
        if (cancelled) return;
        const existingApartment = apartments[0] ?? null;
        setApartmentDraft(createApartmentDraft(existingApartment));
        setApartmentId(existingApartment?.id ?? null);
        setApartmentCount((previous) => Math.max(previous, apartments.length));
        const draft = toSettingsDraft(settings);
        setSettingsDraft({
          ...draft,
          stayName: draft.stayName.trim() || companyName?.trim() || '',
          city: draft.city.trim() || existingApartment?.city || 'الرياض',
          checkInTime: draft.checkInTime.trim() || '15:00',
          checkOutTime: draft.checkOutTime.trim() || '12:00',
        });
        setPrefillLoading(false);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setPrefillError(toArabicErrorMessage(caught));
        setPrefillLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [companyName, prefillTick, repositories]);

  useEffect(() => {
    if (isFirstStepRender.current) {
      isFirstStepRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  const pollWhatsApp = useCallback(async () => {
    try {
      const next = await repositories.whatsapp.get();
      setConnection(next);
      setWhatsappError('');
    } catch (caught) {
      setWhatsappError(toArabicErrorMessage(caught));
    }
  }, [repositories]);

  useEffect(() => {
    if (step !== 3 || linkingTimedOut) return;
    void pollWhatsApp();
    const timer = window.setInterval(() => {
      void pollWhatsApp();
    }, WHATSAPP_POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [linkingTimedOut, pollWhatsApp, step]);

  // A linking attempt stuck in connecting/pending gets an honest timeout with
  // retry instead of polling forever with no rescue (STAY-04).
  useEffect(() => {
    const status = connection?.status;
    if (step !== 3 || (status !== 'connecting' && status !== 'pending')) {
      setLinkingTimedOut(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setLinkingTimedOut(true);
    }, WHATSAPP_LINKING_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [connection?.status, linkingAttempt, step]);

  function handleRetryLinking() {
    setLinkingTimedOut(false);
    setLinkingAttempt((attempt) => attempt + 1);
    void pollWhatsApp();
  }

  useEffect(() => {
    if (step !== 4) return;
    void refreshStatus();
    if (!connection) void pollWhatsApp();
    // Refresh once per entry into review; connection is read, not a trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pollWhatsApp, refreshStatus, step]);

  useEffect(() => {
    const currentStatus = connection?.status ?? null;
    const previousStatus = previousWhatsappStatus.current;
    previousWhatsappStatus.current = currentStatus;
    if (currentStatus !== 'connected') return;
    markStepCompleted(3);
    // Auto-advance only on the transition into connected, so coming back to
    // this step from review never traps the owner in a forward jump.
    if (step === 3 && previousStatus !== 'connected') {
      void refreshStatus();
      setNotice('');
      setFormError('');
      setStep(4);
    }
  }, [connection?.status, markStepCompleted, refreshStatus, step]);

  function goToStep(nextStep: OnboardingStep) {
    setNotice('');
    setFormError('');
    setStep(nextStep);
  }

  function updateApartmentField<K extends keyof ApartmentFormDraft>(
    field: K,
    value: ApartmentFormDraft[K],
  ) {
    setApartmentDraft((previous) => (previous ? { ...previous, [field]: value } : previous));
    setApartmentErrors((previous) => {
      if (!(field in previous)) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  function updateSettingsField<K extends keyof SettingsFormDraft>(
    field: K,
    value: SettingsFormDraft[K],
  ) {
    setSettingsDraft((previous) => (previous ? { ...previous, [field]: value } : previous));
    setSettingsErrors((previous) => {
      if (!(field in previous)) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  async function handleApartmentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!apartmentDraft || busyRef.current) return;
    const errors = validateOnboardingApartment(apartmentDraft);
    setApartmentErrors(errors);
    const firstField = (Object.keys(errors) as Array<keyof ApartmentErrors>)[0];
    if (firstField) {
      document.getElementById(`onboarding-apartment-${firstField}`)?.focus();
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setFormError('');
    try {
      const input = toApartmentInput(apartmentDraft);
      const saved = apartmentId
        ? await repositories.apartments.update(apartmentId, input)
        : await repositories.apartments.create(input);
      setApartmentId(saved.id);
      setApartmentCount((previous) => Math.max(previous, 1));
      markStepCompleted(1);
      await refreshStatus();
      setStep(2);
    } catch (caught) {
      setFormError(toArabicErrorMessage(caught));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function handleSettingsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settingsDraft || busyRef.current) return;
    const errors = validateOnboardingSettings(settingsDraft);
    setSettingsErrors(errors);
    const firstField = (Object.keys(errors) as Array<keyof SettingsErrors>)[0];
    if (firstField) {
      document.getElementById(`onboarding-settings-${firstField}`)?.focus();
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setFormError('');
    try {
      const toSave: SettingsFormDraft = {
        ...settingsDraft,
        stayName: settingsDraft.stayName.trim() || companyName?.trim() || '',
        city: settingsDraft.city.trim() || apartmentDraft?.city.trim() || 'الرياض',
        bankName: settingsDraft.bankName.trim(),
        accountName: settingsDraft.accountName.trim(),
        iban: normalizeIban(settingsDraft.iban),
        alertPhone: settingsDraft.alertPhone.trim(),
        supportPhone: settingsDraft.supportPhone.trim(),
      };
      const saved = await repositories.settings.update(toSave);
      // Review step shows server-normalized values (e.g. alert phone).
      setSettingsDraft({ ...toSave, alertPhone: saved.alertPhone || toSave.alertPhone });
      markStepCompleted(2);
      await refreshStatus();
      setStep(3);
    } catch (caught) {
      setFormError(toArabicErrorMessage(caught));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function handleRequestQr() {
    if (requestingQr || connection?.status === 'connected') return;
    setRequestingQr(true);
    setWhatsappError('');
    try {
      const next = await repositories.whatsapp.requestQr();
      setConnection(next);
    } catch (caught) {
      setWhatsappError(toArabicErrorMessage(caught));
    } finally {
      setRequestingQr(false);
    }
  }

  async function handleRequestPairingCode(event: FormEvent) {
    event.preventDefault();
    if (requestingPairing || connection?.status === 'connected') return;
    if (!pairingPhone.trim()) {
      setWhatsappError('اكتب رقم واتساب المنشأة أولاً.');
      return;
    }
    setRequestingPairing(true);
    setWhatsappError('');
    try {
      const next = await repositories.whatsapp.requestPairingCode(
        pairingPhone.trim(),
      );
      setConnection(next);
      setPairingCode(next.pairingCode ?? '');
    } catch (caught) {
      setWhatsappError(toArabicErrorMessage(caught));
    } finally {
      setRequestingPairing(false);
    }
  }

  async function handleActivate() {
    if (busyRef.current) return;
    if (!status.canActivate && effectiveMissing.length > 0) {
      const firstMissing = effectiveMissing[0]!;
      setNotice(
        `لسّا ناقص: ${effectiveMissing.map((code) => ONBOARDING_MISSING_LABELS[code]).join('، ')}. أكمله عشان تفعّل المنشأة.`,
      );
      setStep(stepForMissingCode(firstMissing));
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setFormError('');
    setNotice('');
    try {
      const activated = await repositories.onboarding.activate();
      onActivated(activated);
    } catch (caught) {
      if (isOnboardingIncompleteError(caught)) {
        await refreshStatus();
        if (caught.missing.length > 0) {
          setNotice(
            `لسّا ناقص: ${caught.missing.map((code) => ONBOARDING_MISSING_LABELS[code]).join('، ')}. أكمله عشان تفعّل المنشأة.`,
          );
          setStep(stepForMissingCode(caught.missing[0]!));
        } else {
          setFormError('إعداد المنشأة غير مكتمل. راجع الخطوات وحاول مرة ثانية.');
        }
      } else {
        setFormError(toArabicErrorMessage(caught));
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function handleSkip() {
    if (busyRef.current) return;
    busyRef.current = true;
    setSkipping(true);
    setFormError('');
    setNotice('');
    try {
      // Skip only records the choice server-side; anything already saved in
      // earlier steps is preserved and resumes from the dashboard card.
      const skipped = await repositories.onboarding.skip();
      onSkipped(skipped);
    } catch (caught) {
      setFormError(toArabicErrorMessage(caught));
    } finally {
      busyRef.current = false;
      setSkipping(false);
    }
  }

  const shellTitle = 'إعداد المنشأة';
  const shellSubtitle =
    'أكمل الخطوات الأربع عشان يبدأ البوت يستقبل حجوزات الضيوف، أو تخطَّ الآن وكمّل لاحقاً من لوحتك — بياناتك المحفوظة تبقى كما هي.';

  if (prefillLoading) {
    return (
      <AuthScreen title={shellTitle} subtitle={shellSubtitle} className="max-w-2xl">
        <LoadingState label="جاري تجهيز خطوات الإعداد…" />
      </AuthScreen>
    );
  }

  if (prefillError || !apartmentDraft || !settingsDraft) {
    return (
      <AuthScreen title={shellTitle} subtitle={shellSubtitle} className="max-w-2xl">
        <Alert variant="destructive" role="alert">
          <Icon name="warning" size={16} />
          <AlertTitle>تعذّر تحميل بيانات الإعداد</AlertTitle>
          <AlertDescription className="text-current">
            {prefillError || 'تعذّر تحميل بيانات الإعداد. حاول مرة ثانية.'}
          </AlertDescription>
        </Alert>
        <Button
          type="button"
          className="auth-submit w-full"
          onClick={() => setPrefillTick((tick) => tick + 1)}
        >
          إعادة المحاولة
        </Button>
        {onLogout ? (
          <Button type="button" variant="outline" className="w-full" onClick={onLogout}>
            تسجيل الخروج
          </Button>
        ) : null}
      </AuthScreen>
    );
  }

  const heading = STEP_HEADINGS[step];
  const whatsappStatus = connection?.status ?? 'unknown';
  const whatsappConnected = whatsappStatus === 'connected';

  const skipButton = (
    <Button
      type="button"
      variant="secondary"
      disabled={busy || skipping}
      onClick={() => void handleSkip()}
    >
      {skipping ? 'جاري التخطي…' : 'تخطي الآن'}
    </Button>
  );

  const navigation = (nextLabel: string, nextDisabled = false) => (
    <div className="flex flex-wrap items-center gap-2">
      {step > 1 ? (
        <Button
          type="button"
          variant="outline"
          disabled={busy || skipping}
          onClick={() => goToStep((step - 1) as OnboardingStep)}
        >
          السابق
        </Button>
      ) : null}
      {skipButton}
      <Button
        type="submit"
        className="auth-submit min-w-0 flex-1"
        disabled={busy || skipping || nextDisabled}
      >
        {busy ? 'جاري الحفظ…' : nextLabel}
      </Button>
    </div>
  );

  return (
    <AuthScreen title={shellTitle} subtitle={shellSubtitle} className="max-w-2xl">
      <OnboardingStepper currentStep={step} completedSteps={completedSteps} />
      <Separator />

      <div className="flex flex-col gap-1">
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="font-heading text-base font-bold outline-none"
        >
          {heading.title}
        </h2>
        <p className="text-xs leading-5 text-muted-foreground">{heading.description}</p>
      </div>

      {notice ? (
        <Alert role="alert">
          <Icon name="warning" size={16} />
          <AlertDescription className="text-current">{notice}</AlertDescription>
        </Alert>
      ) : null}
      {formError ? (
        <Alert variant="destructive" role="alert">
          <Icon name="warning" size={16} />
          <AlertDescription className="text-current">{formError}</AlertDescription>
        </Alert>
      ) : null}

      {step === 1 ? (
        <form
          className="auth-form flex flex-col gap-4"
          noValidate
          onSubmit={handleApartmentSubmit}
        >
          {apartmentCount > 1 ? (
            <p className="text-xs leading-5 text-muted-foreground">
              عندك {apartmentCount} شقق مسجلة. هذه بيانات أول شقة، وباقي الشقق تقدر تعدّلها
              من اللوحة بعد التفعيل.
            </p>
          ) : null}
          <FormErrorSummary errors={apartmentErrorList(apartmentErrors)} />
          <div className="form-grid grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              id="onboarding-apartment-name"
              label="اسم الشقة"
              required
              error={apartmentErrors.name}
            >
              <Input
                id="onboarding-apartment-name"
                type="text"
                value={apartmentDraft.name}
                maxLength={120}
                disabled={busy}
                placeholder="مثال: شقة الياسمين"
                onChange={(event) => updateApartmentField('name', event.target.value)}
              />
            </FormField>
            <FormField
              id="onboarding-apartment-city"
              label="المدينة"
              required
              error={apartmentErrors.city}
            >
              <Input
                id="onboarding-apartment-city"
                type="text"
                value={apartmentDraft.city}
                maxLength={80}
                disabled={busy}
                onChange={(event) => updateApartmentField('city', event.target.value)}
              />
            </FormField>
            <FormField
              id="onboarding-apartment-district"
              label="الحي"
              error={apartmentErrors.district}
            >
              <Input
                id="onboarding-apartment-district"
                type="text"
                value={apartmentDraft.district}
                maxLength={80}
                disabled={busy}
                placeholder="مثال: حي الياسمين"
                onChange={(event) => updateApartmentField('district', event.target.value)}
              />
            </FormField>
            <FormField
              id="onboarding-apartment-pricePerNightSar"
              label="سعر الليلة (ر.س)"
              required
              error={apartmentErrors.pricePerNightSar}
            >
              <Input
                id="onboarding-apartment-pricePerNightSar"
                type="number"
                className="ltr"
                dir="ltr"
                inputMode="decimal"
                min={1}
                step="1"
                value={apartmentDraft.pricePerNightSar}
                disabled={busy}
                placeholder="420"
                onChange={(event) =>
                  updateApartmentField('pricePerNightSar', event.target.value)
                }
              />
            </FormField>
            <FormField
              id="onboarding-apartment-locationUrl"
              label="رابط موقع الشقة (Google Maps)"
              required
              error={apartmentErrors.locationUrl}
              hint="يُرسل للضيف في واتساب."
              className="sm:col-span-2"
            >
              <Input
                id="onboarding-apartment-locationUrl"
                type="url"
                className="ltr"
                dir="ltr"
                inputMode="url"
                value={apartmentDraft.locationUrl}
                disabled={busy}
                placeholder="https://maps.google.com/?q=..."
                onChange={(event) => updateApartmentField('locationUrl', event.target.value)}
              />
            </FormField>
            <FormField
              id="onboarding-apartment-maxGuests"
              label="أقصى عدد ضيوف"
              required
              error={apartmentErrors.maxGuests}
            >
              <Input
                id="onboarding-apartment-maxGuests"
                type="number"
                className="ltr"
                dir="ltr"
                inputMode="numeric"
                min={1}
                step="1"
                value={apartmentDraft.maxGuests}
                disabled={busy}
                onChange={(event) => updateApartmentField('maxGuests', event.target.value)}
              />
            </FormField>
            <div className="grid grid-cols-2 gap-4">
              <FormField
                id="onboarding-apartment-bedrooms"
                label="غرف النوم"
                required
                error={apartmentErrors.bedrooms}
              >
                <Input
                  id="onboarding-apartment-bedrooms"
                  type="number"
                  className="ltr"
                  dir="ltr"
                  inputMode="numeric"
                  min={0}
                  step="1"
                  value={apartmentDraft.bedrooms}
                  disabled={busy}
                  onChange={(event) => updateApartmentField('bedrooms', event.target.value)}
                />
              </FormField>
              <FormField
                id="onboarding-apartment-bathrooms"
                label="الحمامات"
                required
                error={apartmentErrors.bathrooms}
              >
                <Input
                  id="onboarding-apartment-bathrooms"
                  type="number"
                  className="ltr"
                  dir="ltr"
                  inputMode="numeric"
                  min={0}
                  step="1"
                  value={apartmentDraft.bathrooms}
                  disabled={busy}
                  onChange={(event) => updateApartmentField('bathrooms', event.target.value)}
                />
              </FormField>
            </div>
          </div>
          {navigation('التالي')}
        </form>
      ) : null}

      {step === 2 ? (
        <form
          className="auth-form flex flex-col gap-4"
          noValidate
          onSubmit={handleSettingsSubmit}
        >
          <FormErrorSummary errors={settingsErrorList(settingsErrors)} />
          <div className="form-grid grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              id="onboarding-settings-bankName"
              label="اسم البنك"
              required
              error={settingsErrors.bankName}
            >
              <Input
                id="onboarding-settings-bankName"
                type="text"
                value={settingsDraft.bankName}
                maxLength={120}
                disabled={busy}
                onChange={(event) => updateSettingsField('bankName', event.target.value)}
              />
            </FormField>
            <FormField
              id="onboarding-settings-accountName"
              label="اسم صاحب الحساب البنكي"
              required
              error={settingsErrors.accountName}
            >
              <Input
                id="onboarding-settings-accountName"
                type="text"
                value={settingsDraft.accountName}
                maxLength={120}
                disabled={busy}
                onChange={(event) => updateSettingsField('accountName', event.target.value)}
              />
            </FormField>
            <FormField
              id="onboarding-settings-iban"
              label="رقم الآيبان (IBAN)"
              required
              error={settingsErrors.iban}
              hint="يُحفظ بدون مسافات وبأحرف كبيرة."
              className="sm:col-span-2"
            >
              <Input
                id="onboarding-settings-iban"
                type="text"
                className="ltr"
                dir="ltr"
                value={settingsDraft.iban}
                maxLength={42}
                disabled={busy}
                autoComplete="off"
                spellCheck={false}
                placeholder="SA..."
                onChange={(event) => updateSettingsField('iban', event.target.value)}
              />
            </FormField>
            <FormField
              id="onboarding-settings-alertPhone"
              label="رقم جوال التنبيهات"
              required
              error={settingsErrors.alertPhone}
              hint="يفضل رقم مختلف عن رقم واتساب المنشأة عشان ما تختلط التنبيهات برسائل الضيوف. للتجربة يمكنك استخدام الرقم نفسه مؤقتًا."
            >
              <Input
                id="onboarding-settings-alertPhone"
                type="tel"
                className="ltr"
                dir="ltr"
                inputMode="tel"
                autoComplete="tel"
                maxLength={20}
                value={settingsDraft.alertPhone}
                disabled={busy}
                placeholder="05xxxxxxxx"
                onChange={(event) => updateSettingsField('alertPhone', event.target.value)}
              />
            </FormField>
            <FormField
              id="onboarding-settings-supportPhone"
              label="رقم التواصل مع الضيوف"
              error={settingsErrors.supportPhone}
              hint="اختياري — يظهر للضيوف للتواصل عند الحاجة."
            >
              <Input
                id="onboarding-settings-supportPhone"
                type="tel"
                className="ltr"
                dir="ltr"
                inputMode="tel"
                autoComplete="tel"
                maxLength={20}
                value={settingsDraft.supportPhone}
                disabled={busy}
                placeholder="05xxxxxxxx"
                onChange={(event) => updateSettingsField('supportPhone', event.target.value)}
              />
            </FormField>
            <FormField
              id="onboarding-settings-checkInTime"
              label="وقت الدخول"
              required
              error={settingsErrors.checkInTime}
              hint="بتوقيت الرياض."
              className="min-w-0"
            >
              <Input
                id="onboarding-settings-checkInTime"
                type="time"
                className="ltr w-full min-w-0 max-w-full"
                dir="ltr"
                value={settingsDraft.checkInTime}
                disabled={busy}
                onChange={(event) => updateSettingsField('checkInTime', event.target.value)}
              />
            </FormField>
            <FormField
              id="onboarding-settings-checkOutTime"
              label="وقت الخروج"
              required
              error={settingsErrors.checkOutTime}
              hint="بتوقيت الرياض."
              className="min-w-0"
            >
              <Input
                id="onboarding-settings-checkOutTime"
                type="time"
                className="ltr w-full min-w-0 max-w-full"
                dir="ltr"
                value={settingsDraft.checkOutTime}
                disabled={busy}
                onChange={(event) => updateSettingsField('checkOutTime', event.target.value)}
              />
            </FormField>
          </div>
          {navigation('التالي')}
        </form>
      ) : null}

      {step === 3 ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-xs font-medium">
              <Icon name="whatsapp" size={16} />
              حالة الربط
            </span>
            <Badge variant="outline" role="status" aria-live="polite">
              {WHATSAPP_STATUS_LABELS[whatsappStatus]}
            </Badge>
          </div>

          {whatsappError ? (
            <Alert variant="destructive" role="alert">
              <Icon name="warning" size={16} />
              <AlertDescription className="text-current">{whatsappError}</AlertDescription>
            </Alert>
          ) : null}

          {connection?.linkError === 'phone_mismatch' ? (
            <Alert variant="destructive" role="alert" data-testid="onboarding-phone-mismatch">
              <Icon name="warning" size={16} />
              <AlertTitle>رقم الربط مختلف</AlertTitle>
              <AlertDescription className="text-current">
                {WHATSAPP_PHONE_MISMATCH_MESSAGE}
              </AlertDescription>
            </Alert>
          ) : null}

          {linkingTimedOut && !whatsappConnected ? (
            <Alert variant="destructive" role="alert" data-testid="onboarding-linking-timeout">
              <Icon name="warning" size={16} />
              <AlertTitle>تعذّر إكمال ربط واتساب</AlertTitle>
              <AlertDescription className="text-current">
                <p>
                  انتهت مهلة الربط (120 ثانية) ولم يكتمل اتصال واتساب بعد. تأكد من جوال
                  المنشأة ثم أعد المحاولة.
                </p>
                <div className="mt-2">
                  <Button type="button" size="sm" onClick={handleRetryLinking}>
                    <Icon name="refresh" size={14} />
                    إعادة المحاولة
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          ) : null}

          {whatsappConnected ? (
            <Alert>
              <Icon name="check" size={16} />
              <AlertTitle>واتساب مرتبط ويعمل</AlertTitle>
              <AlertDescription className="text-current">
                {connection?.phoneNumber ? (
                  <span dir="ltr">{connection.phoneNumber}</span>
                ) : (
                  'رقم المنشأة جاهز لاستقبال رسائل الضيوف.'
                )}
              </AlertDescription>
            </Alert>
          ) : (
            <div className="flex flex-col gap-3">
              <div
                className="grid grid-cols-2 gap-2"
                role="group"
                aria-label="طريقة ربط واتساب"
              >
                <Button
                  type="button"
                  variant={linkMethod === 'qr' ? 'default' : 'outline'}
                  aria-pressed={linkMethod === 'qr'}
                  onClick={() => setLinkMethod('qr')}
                >
                  <Icon name="qr" size={16} />
                  مسح QR بجوال ثاني
                </Button>
                <Button
                  type="button"
                  variant={linkMethod === 'pairing' ? 'default' : 'outline'}
                  aria-pressed={linkMethod === 'pairing'}
                  onClick={() => setLinkMethod('pairing')}
                >
                  <Icon name="whatsapp" size={16} />
                  الربط من نفس الجوال
                </Button>
              </div>

              {linkMethod === 'qr' ? (
                <div className="flex flex-col items-center gap-3">
                  {connection?.qrPayload ? (
                    <div className="w-full max-w-[220px] border border-border bg-white p-3">
                      <PairingQr payload={connection.qrPayload} />
                    </div>
                  ) : (
                    <div className="flex min-h-52 w-full max-w-[220px] flex-col items-center justify-center gap-2 border border-dashed border-border bg-muted/30 p-4 text-center">
                      <Icon name="qr" size={32} />
                      <span className="text-xs leading-5 text-muted-foreground">
                        {connection?.status === 'pending' || connection?.status === 'connecting'
                          ? 'بانتظار تجهيز رمز QR… بنحدّث الحالة تلقائياً.'
                          : 'رمز QR يظهر هنا بعد بدء جلسة الربط.'}
                      </span>
                    </div>
                  )}
                  <p className="text-center text-xs leading-5 text-muted-foreground">
                    من جوال المنشأة: واتساب ← الأجهزة المرتبطة ← ربط جهاز، ثم امسح
                    الرمز. لا تشارك الرمز مع أي أحد.
                  </p>
                  <Button
                    type="button"
                    variant={connection?.qrPayload ? 'outline' : 'default'}
                    disabled={requestingQr}
                    onClick={() => void handleRequestQr()}
                  >
                    <Icon name="qr" size={16} />
                    {requestingQr
                      ? 'جاري التجهيز…'
                      : connection?.qrPayload
                        ? 'تحديث رمز QR'
                        : 'إنشاء رمز QR'}
                  </Button>
                </div>
              ) : (
                <form
                  className="flex flex-col gap-3"
                  noValidate
                  onSubmit={(event) => void handleRequestPairingCode(event)}
                >
                  <FormField
                    id="onboarding-whatsapp-phone"
                    label="رقم واتساب المنشأة"
                    hint="اكتب الرقم اللي عليه واتساب في هذا الجوال، مثال: 05XXXXXXXX."
                  >
                    <Input
                      id="onboarding-whatsapp-phone"
                      type="tel"
                      className="ltr w-full min-w-0 max-w-full"
                      dir="ltr"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="05XXXXXXXX"
                      value={pairingPhone}
                      disabled={requestingPairing}
                      onChange={(event) => setPairingPhone(event.target.value)}
                    />
                  </FormField>
                  {pairingCode ? (
                    <div className="flex flex-col items-center gap-2">
                      <span className="text-xs font-medium text-muted-foreground">
                        رمز الربط
                      </span>
                      <code
                        data-testid="onboarding-pairing-code"
                        className="border border-border bg-muted/40 px-4 py-2.5 font-mono text-2xl font-semibold tracking-wider text-foreground"
                        dir="ltr"
                      >
                        {pairingCode.length === 8
                          ? `${pairingCode.slice(0, 4)}-${pairingCode.slice(4)}`
                          : pairingCode}
                      </code>
                      <p className="text-center text-xs leading-5 text-muted-foreground">
                        في واتساب: الأجهزة المرتبطة ← ربط جهاز ← الربط برقم الهاتف
                        بدلاً من ذلك، ثم اكتب الرمز. لا تشاركه مع أي أحد.
                      </p>
                    </div>
                  ) : null}
                  <Button type="submit" disabled={requestingPairing}>
                    <Icon name="whatsapp" size={16} />
                    {requestingPairing
                      ? 'جاري إنشاء الرمز…'
                      : pairingCode
                        ? 'طلب رمز جديد'
                        : 'إنشاء رمز الربط'}
                  </Button>
                </form>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy || skipping}
              onClick={() => goToStep(2)}
            >
              السابق
            </Button>
            {skipButton}
            <Button
              type="button"
              className="auth-submit min-w-0 flex-1"
              disabled={busy || skipping || !whatsappConnected}
              onClick={() => goToStep(4)}
            >
              التالي
            </Button>
          </div>
          {!whatsappConnected ? (
            <p className="text-center text-xs leading-5 text-muted-foreground">
              يفتح زر التالي أول ما يكتمل الربط، وبننتقل تلقائياً للمراجعة.
            </p>
          ) : null}
        </div>
      ) : null}

      {step === 4 ? (
        <div className="flex flex-col gap-4">
          {effectiveMissing.length > 0 ? (
            <Alert role="alert">
              <Icon name="warning" size={16} />
              <AlertTitle>لسّا فيه خطوات ناقصة</AlertTitle>
              <AlertDescription className="text-current">
                الناقص: {effectiveMissing.map((code) => ONBOARDING_MISSING_LABELS[code]).join('، ')}.
              </AlertDescription>
            </Alert>
          ) : null}

          <section aria-label="ملخص الشقة" className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading text-sm font-semibold">الشقة</h3>
              <Button type="button" variant="link" size="sm" onClick={() => goToStep(1)}>
                تعديل الشقة
              </Button>
            </div>
            <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
              <div className="border border-border px-3 py-2">
                <dt className="text-muted-foreground">اسم الشقة</dt>
                <dd className="mt-0.5 font-semibold">{apartmentDraft.name || 'غير مدخلة'}</dd>
              </div>
              <div className="border border-border px-3 py-2">
                <dt className="text-muted-foreground">المدينة والحي</dt>
                <dd className="mt-0.5 font-semibold">
                  {[apartmentDraft.city, apartmentDraft.district].filter(Boolean).join(' — ') ||
                    'غير مدخلة'}
                </dd>
              </div>
              <div className="border border-border px-3 py-2">
                <dt className="text-muted-foreground">سعر الليلة</dt>
                <dd className="mt-0.5 font-semibold">
                  {Number(apartmentDraft.pricePerNightSar) > 0
                    ? formatSar(Number(apartmentDraft.pricePerNightSar))
                    : 'غير مدخل'}
                </dd>
              </div>
              <div className="border border-border px-3 py-2">
                <dt className="text-muted-foreground">عدد الشقق المسجلة</dt>
                <dd className="mt-0.5 font-semibold">{Math.max(apartmentCount, 0)}</dd>
              </div>
            </dl>
          </section>

          <Separator />

          <section aria-label="ملخص الدفع والتنبيهات" className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading text-sm font-semibold">الدفع والتنبيهات</h3>
              <Button type="button" variant="link" size="sm" onClick={() => goToStep(2)}>
                تعديل الدفع والتنبيهات
              </Button>
            </div>
            <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
              <div className="border border-border px-3 py-2">
                <dt className="text-muted-foreground">البنك والحساب</dt>
                <dd className="mt-0.5 font-semibold">
                  {[settingsDraft.bankName, settingsDraft.accountName]
                    .filter(Boolean)
                    .join(' — ') || 'غير مدخلة'}
                </dd>
              </div>
              <div className="border border-border px-3 py-2">
                <dt className="text-muted-foreground">رقم الآيبان</dt>
                <dd className="mt-0.5 font-semibold" dir="ltr">
                  {settingsDraft.iban || 'غير مدخل'}
                </dd>
              </div>
              <div className="border border-border px-3 py-2">
                <dt className="text-muted-foreground">رقم جوال التنبيهات</dt>
                <dd className="mt-0.5 font-semibold" dir="ltr">
                  {settingsDraft.alertPhone || 'غير مدخل'}
                </dd>
              </div>
              <div className="border border-border px-3 py-2">
                <dt className="text-muted-foreground">الدخول والخروج</dt>
                <dd className="mt-0.5 font-semibold">
                  دخول {formatTimeAr(settingsDraft.checkInTime)} — خروج{' '}
                  {formatTimeAr(settingsDraft.checkOutTime)}
                </dd>
              </div>
              {settingsDraft.supportPhone ? (
                <div className="border border-border px-3 py-2">
                  <dt className="text-muted-foreground">رقم التواصل مع الضيوف</dt>
                  <dd className="mt-0.5 font-semibold" dir="ltr">
                    {settingsDraft.supportPhone}
                  </dd>
                </div>
              ) : null}
            </dl>
          </section>

          <Separator />

          <section aria-label="ملخص ربط واتساب" className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading text-sm font-semibold">واتساب</h3>
              <Button type="button" variant="link" size="sm" onClick={() => goToStep(3)}>
                تعديل ربط واتساب
              </Button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border border-border px-3 py-2 text-xs">
              <span className="font-semibold" dir={connection?.phoneNumber ? 'ltr' : undefined}>
                {connection?.phoneNumber || 'غير مرتبط'}
              </span>
              <Badge variant="outline">{WHATSAPP_STATUS_LABELS[whatsappStatus]}</Badge>
            </div>
          </section>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy || skipping}
              onClick={() => goToStep(3)}
            >
              السابق
            </Button>
            {skipButton}
            <Button
              type="button"
              className="auth-submit min-w-0 flex-1"
              disabled={busy || skipping}
              onClick={() => void handleActivate()}
            >
              {busy ? 'جاري التفعيل…' : 'تفعيل المنشأة وفتح اللوحة'}
            </Button>
          </div>
        </div>
      ) : null}

      {onLogout ? (
        <>
          <Separator />
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            disabled={busy}
            onClick={onLogout}
          >
            تسجيل الخروج
          </Button>
        </>
      ) : null}
    </AuthScreen>
  );
}

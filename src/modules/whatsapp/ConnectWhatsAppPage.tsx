import { useEffect, useState, type FormEvent } from 'react';
import { useData } from '../../app/DataProvider';
import { useRepoQuery } from '../../app/useRepoQuery';
import { useToast } from '../../app/ToastProvider';
import { EmptyState, ErrorState, LoadingState } from '../../components/EmptyState';
import { FormField } from '../../components/FormField';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import { Alert, AlertDescription, AlertTitle } from '../../components/ui/alert';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { toArabicErrorMessage } from '../../data/api/errors';
import { riyadhDateAndTimeFromIso } from '../../data/time';
import type { WhatsAppConnectionStatus } from '../../data/types';
import { formatDateAr, formatTimeAr } from '../../shared/format';
import { WHATSAPP_PHONE_MISMATCH_MESSAGE, WHATSAPP_STATUS_LABELS } from '../../shared/labels';
import { isValidPhoneNumber } from '../../shared/validation';
import { PairingQr } from './PairingQr';

const POLL_INTERVAL_MS = 4_000;
const CONNECTING_TIMEOUT_MS = 120_000;
const PAIRING_CODE_LENGTH = 8;

type LinkingMethod = 'qr' | 'phone';

function normalizePairingCode(code: string): string {
  return code.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, PAIRING_CODE_LENGTH);
}

function formatPairingCode(code: string): string {
  const cleaned = normalizePairingCode(code);
  return cleaned.length > 4 ? `${cleaned.slice(0, 4)}-${cleaned.slice(4)}` : cleaned;
}

function formatConnectedAt(iso: string | null): string {
  if (!iso) return 'غير متوفر';
  const { date, time } = riyadhDateAndTimeFromIso(iso);
  if (!date) return 'غير متوفر';
  return `${formatDateAr(date)} — ${formatTimeAr(time)} بتوقيت الرياض`;
}

const STATUS_DESCRIPTION: Record<WhatsAppConnectionStatus, string> = {
  connected:
    'الرقم مرتبط بمحرك صاحي للشقق ويستقبل رسائل الضيوف ويرسل تأكيدات الحجز تلقائياً.',
  connecting: 'قيد الربط… لحظات ويصير الرقم نشط',
  pending:
    'جلسة الربط مفتوحة وبانتظار إكمال الخطوة من جوال المنشأة عبر واتساب > الأجهزة المرتبطة.',
  disconnected:
    'الرقم غير مرتبط حالياً. أعد الربط من جوال المنشأة عشان يستقبل البوت رسائل الضيوف.',
  unknown:
    'حالة ربط واتساب غير معروفة حالياً. بنعيد المحاولة تلقائياً ولا نفترض أن الرقم غير متصل.',
};

const STATUS_BADGE_CLASS: Record<WhatsAppConnectionStatus, string> = {
  connected: 'border-[var(--brand-lime)]/40 bg-[var(--brand-lime)]/15 text-[var(--brand-lime)]',
  connecting: 'border-primary-foreground/25 bg-primary-foreground/10 text-primary-foreground',
  pending: 'border-amber-200/40 bg-amber-200/10 text-amber-100',
  disconnected: 'border-red-200/40 bg-red-200/10 text-red-100',
  unknown: 'border-primary-foreground/25 bg-primary-foreground/10 text-primary-foreground',
};

export function ConnectWhatsAppPage() {
  const { repositories, invalidate } = useData();
  const { toast } = useToast();
  const canManageDemo = repositories.capabilities.manageWhatsApp;
  const canLink = repositories.capabilities.manageWhatsAppLinking;
  const [pollTick, setPollTick] = useState(0);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const [method, setMethod] = useState<LinkingMethod>('qr');
  const [phoneInput, setPhoneInput] = useState('');
  const [phonePrefilled, setPhonePrefilled] = useState(false);
  const [requestedPairingCode, setRequestedPairingCode] = useState<string | null>(
    null,
  );
  const [connectingTimedOut, setConnectingTimedOut] = useState(false);
  const [preferLinking, setPreferLinking] = useState(false);

  const { data, loading, error, errorMessage } = useRepoQuery(
    () =>
      Promise.all([repositories.whatsapp.get(), repositories.settings.get()]).then(
        ([connection, settings]) => ({ connection, settings }),
      ),
    [pollTick],
  );

  const connection = data?.connection ?? null;
  const settings = data?.settings ?? null;
  const serverStatus = connection?.status ?? 'unknown';
  const qrStatus = connection?.qrStatus ?? 'unknown';
  const hasQrPayload = Boolean(connection?.qrPayload);
  const unknownQrState =
    serverStatus !== 'connected' &&
    serverStatus !== 'connecting' &&
    qrStatus === 'unknown' &&
    !(serverStatus === 'pending' && hasQrPayload) &&
    !requestedPairingCode &&
    !preferLinking;
  const status: WhatsAppConnectionStatus =
    serverStatus === 'connecting' && preferLinking
      ? 'pending'
      : serverStatus === 'disconnected' &&
          requestedPairingCode &&
          connection?.status !== 'connected'
        ? 'pending'
        : serverStatus === 'unknown' || unknownQrState
          ? 'unknown'
          : serverStatus;
  const phoneNumber = connection?.phoneNumber || settings?.whatsappNumber || '';

  const pollingEnabled =
    Boolean(data) && connection?.status !== 'connected' && !error && !connectingTimedOut;

  useEffect(() => {
    if (!pollingEnabled) return;
    const timer = window.setInterval(() => {
      setPollTick((tick) => tick + 1);
    }, POLL_INTERVAL_MS);
    const refreshOnFocus = () => setPollTick((tick) => tick + 1);
    const refreshOnVisible = () => {
      if (document.visibilityState === 'visible') setPollTick((tick) => tick + 1);
    };
    window.addEventListener('focus', refreshOnFocus);
    document.addEventListener('visibilitychange', refreshOnVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshOnFocus);
      document.removeEventListener('visibilitychange', refreshOnVisible);
    };
  }, [pollingEnabled]);

  useEffect(() => {
    if (connection?.status !== 'connecting' || preferLinking) {
      setConnectingTimedOut(false);
      if (connection?.status !== 'connecting') setPreferLinking(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setConnectingTimedOut(true);
    }, CONNECTING_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [connection?.status, preferLinking]);

  useEffect(() => {
    if (connection?.status === 'connected') {
      setRequestedPairingCode(null);
    }
  }, [connection?.status]);

  useEffect(() => {
    if (!phonePrefilled && settings?.whatsappNumber) {
      setPhoneInput(settings.whatsappNumber);
      setPhonePrefilled(true);
    }
  }, [phonePrefilled, settings?.whatsappNumber]);

  useEffect(() => {
    if (connection?.status === 'pending' && connection.pairingCode && !connection.qrPayload) {
      setMethod('phone');
    }
  }, [connection?.status, connection?.pairingCode, connection?.qrPayload]);

  const activePairingCode =
    status === 'connected'
      ? ''
      : normalizePairingCode(requestedPairingCode ?? connection?.pairingCode ?? '');
  const formattedPairingCode = activePairingCode ? formatPairingCode(activePairingCode) : '';
  const hasPairingCode = activePairingCode.length > 0;
  const hasQr = status === 'pending' && hasQrPayload;
  const qrWaiting =
    status === 'pending' &&
    !hasQr &&
    !hasPairingCode &&
    (qrStatus === 'waiting' || qrStatus === 'unknown');

  async function runAction(
    key: string,
    action: () => Promise<unknown>,
    successMessage: string,
  ) {
    if (busyAction) return;
    setBusyAction(key);
    setActionError('');
    try {
      await action();
      toast(successMessage);
      invalidate();
    } catch (caught) {
      const message = toArabicErrorMessage(caught);
      setActionError(message);
      toast(message, 'error');
    } finally {
      setBusyAction(null);
    }
  }

  function handleStartQr() {
    if (!canLink || busyAction || status === 'connected') return;
    setMethod('qr');
    setRequestedPairingCode(null);
    void runAction(
      'qr',
      () => repositories.whatsapp.requestQr(),
      'تم تجهيز رمز QR جديد. امسحه من جوال المنشأة.',
    );
  }

  function handleRequestPairingCode(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!canLink || busyAction || status === 'connected') return;
    const trimmed = phoneInput.trim();
    if (!isValidPhoneNumber(trimmed)) {
      const message = 'أدخل رقم جوال صحيح مع رمز الدولة.';
      setActionError(message);
      toast(message, 'error');
      return;
    }
    setMethod('phone');
    void runAction(
      'pairing-code',
      async () => {
        const next = await repositories.whatsapp.requestPairingCode(trimmed);
        setRequestedPairingCode(
          next.status === 'connected' ? null : next.pairingCode ? normalizePairingCode(next.pairingCode) : null,
        );
      },
      'تم إنشاء رمز الربط. أدخله في تطبيق واتساب على الجوال.',
    );
  }

  async function handleCopyPairingCode() {
    if (!activePairingCode) return;
    setActionError('');
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard_unavailable');
      await navigator.clipboard.writeText(activePairingCode);
      toast('تم نسخ رمز الربط.');
    } catch {
      const message = 'تعذّر نسخ رمز الربط. انسخه يدوياً.';
      setActionError(message);
      toast(message, 'error');
    }
  }

  function handleRefreshStatus() {
    setPollTick((tick) => tick + 1);
    invalidate();
    toast('تم تحديث حالة الاتصال.');
  }

  function handleRetryConnecting() {
    setConnectingTimedOut(false);
    setPreferLinking(true);
    setPollTick((tick) => tick + 1);
    invalidate();
  }

  function handleSimulate(statusToSet: WhatsAppConnectionStatus, message: string) {
    void runAction(`simulate-${statusToSet}`, async () => {
      await repositories.whatsapp.setStatus(statusToSet);
    }, message);
  }

  return (
    <div className="page flex flex-col gap-5">
      <PageHeader
        eyebrow="تكامل واتساب"
        title="ربط واتساب"
        description="اربط رقم واتساب المنشأة بمحرك صاحي للشقق عبر رمز QR أو رقم الهاتف وتابع حالة الاتصال المباشرة."
      />

      {loading && !data ? (
        <LoadingState />
      ) : error || !data || !connection ? (
        <ErrorState onRetry={() => invalidate()} message={errorMessage ?? undefined} />
      ) : (
        <>
          <section aria-label="حالة اتصال واتساب">
            <Card className="gap-4 border-0 bg-primary py-5 text-primary-foreground ring-0">
              <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 px-5">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-xs font-semibold text-[var(--brand-lime)]">
                    <Icon name="whatsapp" size={16} />
                    قناة الحجوزات والردود التلقائية
                  </p>
                  <h2 className="mt-1 font-heading text-lg font-bold">
                    حالة الاتصال الحالية
                  </h2>
                </div>
                <Badge
                  variant="outline"
                  role="status"
                  aria-live="polite"
                  data-testid="whatsapp-status-badge"
                  className={`h-auto px-3 py-1 text-xs font-semibold ${STATUS_BADGE_CLASS[status]}`}
                >
                  {WHATSAPP_STATUS_LABELS[status]}
                </Badge>
              </CardHeader>
              <CardContent className="flex flex-col gap-4 px-5">
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="border border-primary-foreground/15 bg-primary-foreground/5 p-3">
                    <dt className="text-xs text-primary-foreground/60">رقم واتساب المنشأة</dt>
                    <dd
                      className="mt-1 text-sm font-semibold"
                      dir={phoneNumber ? 'ltr' : undefined}
                    >
                      {phoneNumber || 'غير مرتبط'}
                    </dd>
                  </div>
                  <div className="border border-primary-foreground/15 bg-primary-foreground/5 p-3">
                    <dt className="text-xs text-primary-foreground/60">وقت الاتصال</dt>
                    <dd className="mt-1 text-xs font-semibold leading-6">
                      {status === 'connected'
                        ? formatConnectedAt(connection.connectedAt)
                        : status === 'unknown'
                          ? 'الحالة غير معروفة حالياً'
                          : 'ما فيه اتصال نشط'}
                    </dd>
                  </div>
                </dl>
                {status === 'connected' ? (
                  <strong className="font-heading text-sm font-semibold">
                    واتساب مرتبط ويعمل
                  </strong>
                ) : null}
                <p className="text-xs leading-5 text-primary-foreground/70">
                  {STATUS_DESCRIPTION[status]}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
                    onClick={handleRefreshStatus}
                    disabled={busyAction !== null}
                  >
                    <Icon name="refresh" size={14} />
                    تحديث الحالة
                  </Button>
                </div>
                {actionError ? (
                  <Alert variant="destructive" className="border-red-300/40 bg-red-300/10 text-red-100">
                    <Icon name="warning" size={16} />
                    <AlertDescription className="text-current">{actionError}</AlertDescription>
                  </Alert>
                ) : null}
              </CardContent>
            </Card>
          </section>

          {connection.linkError === 'phone_mismatch' ? (
            <Alert
              variant="destructive"
              data-testid="whatsapp-phone-mismatch"
              className="border-destructive/30 bg-destructive/5 p-4"
            >
              <Icon name="warning" size={16} />
              <AlertTitle>رقم الربط مختلف</AlertTitle>
              <AlertDescription className="text-current">
                <p>{WHATSAPP_PHONE_MISMATCH_MESSAGE}</p>
              </AlertDescription>
            </Alert>
          ) : null}

          {status === 'disconnected' ? (
            <Alert className="whatsapp-disconnected-alert border-red-200 bg-red-50/70 text-red-950">
              <Icon name="warning" size={16} />
              <AlertTitle>واتساب غير متصل</AlertTitle>
              <AlertDescription className="text-current">
                <p>
                  انقطع اتصال واتساب عن محرك صاحي للشقق. أعد الربط عشان توصل رسائل الضيوف للبوت
                  من جديد.
                </p>
                {canLink ? (
                  <div className="mt-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleStartQr}
                      disabled={busyAction !== null}
                    >
                      <Icon name="qr" size={14} />
                      {busyAction === 'qr' ? 'جاري التجهيز…' : 'إعادة الربط'}
                    </Button>
                  </div>
                ) : (
                  <p className="mt-2 text-xs">ربط واتساب متاح لصاحب الحساب فقط.</p>
                )}
              </AlertDescription>
            </Alert>
          ) : null}

          {status === 'unknown' ? (
            <section
              aria-label="حالة اتصال واتساب غير معروفة"
              data-testid="whatsapp-unknown-state"
            >
              <Alert className="border-amber-200 bg-amber-50 text-amber-950">
                <Icon name="warning" size={16} />
                <AlertTitle>حالة ربط واتساب غير معروفة</AlertTitle>
                <AlertDescription className="text-current">
                  <p>
                    ما قدرنا نحدد حالة ربط واتساب حالياً. بنعيد المحاولة تلقائياً دون اعتبار
                    الرقم غير متصل.
                  </p>
                  {canLink ? (
                    <div className="mt-2">
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleStartQr}
                        disabled={busyAction !== null}
                      >
                        <Icon name="qr" size={14} />
                        {busyAction === 'qr' ? 'جاري التجهيز…' : 'إنشاء رمز QR'}
                      </Button>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs">إنشاء رمز QR وربط واتساب متاح لصاحب الحساب فقط.</p>
                  )}
                </AlertDescription>
              </Alert>
            </section>
          ) : null}

          {status === 'connecting' && connectingTimedOut ? (
            <Alert
              variant="destructive"
              data-testid="whatsapp-connecting-error"
              className="border-destructive/30 bg-destructive/5 p-4"
            >
              <Icon name="warning" size={16} />
              <AlertTitle>تعذّر إكمال ربط واتساب</AlertTitle>
              <AlertDescription className="text-current">
                <p>
                  انتهت مهلة الربط (120 ثانية) ولم يكتمل اتصال واتساب بعد. أعد المحاولة لعرض
                  رمز QR من جديد.
                </p>
                <div className="mt-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleRetryConnecting}
                    disabled={busyAction !== null}
                  >
                    <Icon name="refresh" size={14} />
                    إعادة المحاولة
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          ) : status === 'connecting' ? (
            <section aria-label="جاري ربط واتساب" data-testid="whatsapp-connecting-state">
              <Card className="gap-4 py-4">
                <CardContent className="flex flex-col gap-3 px-4">
                  <LoadingState label="يتم الآن استكمال الربط…" />
                  <p className="text-center text-xs leading-5 text-muted-foreground">
                    لا تغلق الصفحة. تتحدث حالة الاتصال هنا تلقائياً بعد اكتمال الربط.
                  </p>
                </CardContent>
              </Card>
            </section>
          ) : status === 'connected' ? (
            canLink ? (
            <section aria-label="تعليمات ما بعد الربط">
              <Card className="gap-4 py-4">
                <CardHeader className="px-4">
                  <h2 className="card-title font-heading text-sm font-semibold">
                    خطوات التأكد بعد الربط
                  </h2>
                  <p className="card-subtitle mt-1 text-xs leading-5 text-muted-foreground">
                    تأكد من عمل البوت والحجز قبل استقبال حجوزات الضيوف.
                  </p>
                </CardHeader>
                <CardContent className="px-4">
                  <ol className="flex list-decimal flex-col gap-3 ps-5 text-xs leading-6">
                    <li>
                      أرسل رسالة تجريبية من رقم ثاني وتأكد أن البوت يرد برسالة الترحيب ويسأل عن
                      تاريخ الوصول والمغادرة.
                    </li>
                    <li>جرّب الحجز بالضغط على زر أو كتابة التاريخ وعدد الليالي.</li>
                    <li>تأكد أن الحجز ظهر في لوحة التحكم.</li>
                  </ol>
                </CardContent>
              </Card>
            </section>
            ) : (
              <section aria-label="حالة الربط للعرض فقط">
                <Card className="py-4">
                  <CardContent className="px-4 text-xs leading-6 text-muted-foreground">
                    واتساب مرتبط ويعمل. إدارة الربط ورموز QR متاحة لصاحب الحساب فقط.
                  </CardContent>
                </Card>
              </section>
            )
          ) : status === 'unknown' ? null : !canLink ? (
            <section aria-label="حالة الربط للعرض فقط">
              <Card className="py-4">
                <CardContent className="px-4 text-xs leading-6 text-muted-foreground">
                  {status === 'pending'
                    ? 'جلسة الربط مفتوحة وبانتظار إكمالها من صاحب الحساب. عرض رمز QR أو رمز الربط متاح لصاحب الحساب فقط.'
                    : 'ربط واتساب ورموز QR متاحة لصاحب الحساب فقط.'}
                </CardContent>
              </Card>
            </section>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
              <section aria-label="رمز QR للربط">
                <Card className="h-full gap-4 py-4">
                  <CardHeader className="px-4">
                    <h2 className="card-title font-heading text-sm font-semibold">
                      ربط جهاز واتساب
                    </h2>
                    <p className="card-subtitle mt-1 text-xs leading-5 text-muted-foreground">
                      اختر طريقة الربط بنفس خطوات واتساب ويب: امسح رمز QR أو اربط برقم الهاتف.
                    </p>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-4 px-4">
                    <div
                      className="grid grid-cols-2 gap-2"
                      role="group"
                      aria-label="طريقة الربط"
                    >
                      <Button
                        type="button"
                        aria-pressed={method === 'qr'}
                        variant={method === 'qr' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setMethod('qr')}
                      >
                        مسح رمز QR
                      </Button>
                      <Button
                        type="button"
                        aria-pressed={method === 'phone'}
                        variant={method === 'phone' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setMethod('phone')}
                      >
                        الربط برقم الهاتف
                      </Button>
                    </div>

                    {method === 'qr' ? (
                      <div
                        className="flex flex-col items-center gap-3"
                        role="tabpanel"
                        aria-label="مسح رمز QR"
                      >
                        {hasQr ? (
                          <>
                            <div className="w-full max-w-[220px] border border-border bg-white p-3">
                              <PairingQr payload={connection.qrPayload ?? ''} />
                            </div>
                            <p className="text-center text-xs leading-5 text-muted-foreground">
                              امسح الرمز من تطبيق واتساب في جوال المنشأة عبر الأجهزة المرتبطة ←
                              ربط جهاز.
                            </p>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={handleStartQr}
                              disabled={busyAction !== null}
                            >
                              <Icon name="refresh" size={14} />
                              {busyAction === 'qr' ? 'جاري التحديث…' : 'تحديث رمز QR'}
                            </Button>
                          </>
                        ) : (
                          <>
                            <div className="flex min-h-52 w-full max-w-[220px] flex-col items-center justify-center gap-2 border border-dashed border-border bg-muted/30 p-4 text-center">
                              <Icon name="qr" size={32} />
                              <span
                                className="text-xs leading-5 text-muted-foreground"
                                data-testid={qrWaiting ? 'whatsapp-qr-preparing' : undefined}
                              >
                                {qrWaiting
                                  ? 'بانتظار تجهيز رمز QR… بنحدّث الحالة تلقائياً.'
                                  : 'رمز QR يظهر هنا بعد بدء جلسة الربط.'}
                              </span>
                            </div>
                            <Button
                              type="button"
                              size="sm"
                              onClick={handleStartQr}
                              disabled={busyAction !== null}
                            >
                              <Icon name="qr" size={14} />
                              {busyAction === 'qr' ? 'جاري التجهيز…' : 'إنشاء رمز QR'}
                            </Button>
                          </>
                        )}
                      </div>
                    ) : (
                      <form
                        className="flex flex-col gap-3"
                        role="tabpanel"
                        aria-label="الربط برقم الهاتف"
                        noValidate
                        onSubmit={handleRequestPairingCode}
                      >
                        <FormField
                          id="whatsapp-phone"
                          label="رقم الهاتف مع رمز الدولة"
                          hint="اكتب رقم واتساب المنشأة بالصيغة الدولية، مثال: +966 5X XXX XXXX."
                        >
                          <Input
                            id="whatsapp-phone"
                            type="tel"
                            className="ltr"
                            dir="ltr"
                            inputMode="tel"
                            autoComplete="tel"
                            placeholder="+966 5X XXX XXXX"
                            value={phoneInput}
                            disabled={busyAction !== null}
                            onChange={(event) => {
                              setPhoneInput(event.target.value);
                              setPhonePrefilled(true);
                            }}
                          />
                        </FormField>

                        {hasPairingCode ? (
                          <div className="flex flex-col items-center gap-2">
                            <span className="text-xs font-medium text-muted-foreground">
                              رمز الربط المكوّن من 8 خانات
                            </span>
                            <div
                              className="flex w-full max-w-[19rem] items-center justify-between gap-2 border border-border bg-muted/40 px-3 py-2.5"
                              dir="ltr"
                            >
                              <code
                                data-testid="pairing-code"
                                className="font-mono text-2xl font-semibold tracking-wider text-foreground"
                                aria-label="رمز الربط المكوّن من 8 خانات"
                              >
                                {formattedPairingCode}
                              </code>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => void handleCopyPairingCode()}
                                disabled={busyAction !== null}
                              >
                                نسخ الرمز
                              </Button>
                            </div>
                            <p className="text-center text-xs leading-5 text-muted-foreground">
                              أدخل الرمز في تطبيق واتساب على الجوال عند طلب الربط برقم الهاتف.
                            </p>
                          </div>
                        ) : null}

                        <Button
                          type="submit"
                          size="sm"
                          disabled={busyAction !== null}
                        >
                          <Icon name="qr" size={14} />
                          {busyAction === 'pairing-code'
                            ? 'جاري إنشاء الرمز…'
                            : hasPairingCode
                              ? 'طلب رمز جديد'
                              : 'متابعة'}
                        </Button>
                      </form>
                    )}
                  </CardContent>
                </Card>
              </section>

            <section aria-label="تعليمات الربط">
              <Card className="h-full gap-4 py-4">
                <CardHeader className="px-4">
                  <h2 className="card-title font-heading text-sm font-semibold">
                    خطوات الربط من جوال المنشأة
                  </h2>
                  <p className="card-subtitle mt-1 text-xs leading-5 text-muted-foreground">
                    تعمل هذه الخطوات من تطبيق واتساب الرسمي على جوال المنشأة (وليس واتساب بزنس
                    API).
                  </p>
                </CardHeader>
                <CardContent className="px-4">
                  <ol className="flex list-decimal flex-col gap-3 ps-5 text-xs leading-6">
                    <li>
                      افتح واتساب في جوال المنشأة ثم ادخل على{' '}
                      <strong>الإعدادات ← الأجهزة المرتبطة</strong>.
                    </li>
                    <li>
                      اختر <strong>ربط جهاز</strong> ثم امسح رمز QR الظاهر في هذه الصفحة، أو اختر{' '}
                      <strong>الربط برقم الهاتف</strong>.
                    </li>
                    <li>
                      إذا اخترت الربط برقم الهاتف، أدخل رمز الربط المكوّن من 8 خانات في الخانات
                      الظاهرة هنا.
                    </li>
                    <li>
                      انتظر ظهور رسالة تأكيد الربط في الجوال؛ راح تتحدث حالة الاتصال هنا تلقائياً
                      خلال لحظات دون تحديث الصفحة.
                    </li>
                    <li>
                      أرسل رسالة تجريبية من رقم ثاني وتأكد أن البوت يرد برسالة الترحيب ويسأل عن
                      تاريخ الوصول والمغادرة.
                    </li>
                  </ol>
                  <p className="mt-4 border border-border bg-muted/40 px-3.5 py-2.5 text-xs leading-5 text-muted-foreground">
                    لا تشارك رمز QR أو رمز الربط مع أي أحد. الرمز يفتح جلسة واتساب المنشأة ويجب
                    أن يُدخل من الجوال المسؤول فقط.
                  </p>
                  {settings ? (
                    <dl className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                      <div className="border border-border px-3 py-2">
                        <dt className="text-muted-foreground">اسم المنشأة</dt>
                        <dd className="mt-0.5 font-semibold">{settings.stayName}</dd>
                      </div>
                      <div className="border border-border px-3 py-2">
                        <dt className="text-muted-foreground">رقم تنبيهات المالك</dt>
                        <dd className="mt-0.5 font-semibold" dir="ltr">
                          {settings.ownerAlertNumber || 'غير محدد'}
                        </dd>
                      </div>
                    </dl>
                  ) : null}
                </CardContent>
              </Card>
            </section>
            </div>
          )}

          {canManageDemo ? (
            <section aria-label="أدوات العرض التجريبي">
              <Card className="gap-3 border-dashed py-4">
                <CardHeader className="px-4">
                  <h2 className="card-title font-heading text-sm font-semibold">
                    محاكاة حالة الاتصال (عرض تجريبي)
                  </h2>
                  <p className="card-subtitle mt-1 text-xs leading-5 text-muted-foreground">
                    هذه الأزرار تظهر في البيانات المحلية فقط لتجربة الحالات المختلفة. في النسخة
                    المتصلة بالمحرك تُدار الحالة من خدمة واتساب.
                  </p>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2 px-4">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleSimulate('connected', 'تمت محاكاة اتصال واتساب.')}
                    disabled={busyAction !== null || status === 'connected'}
                  >
                    محاكاة الاتصال
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      handleSimulate('pending', 'تمت محاكاة انتظار ربط واتساب.')
                    }
                    disabled={busyAction !== null || status === 'pending'}
                  >
                    محاكاة انتظار الربط
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      handleSimulate('disconnected', 'تمت محاكاة انقطاع واتساب.')
                    }
                    disabled={busyAction !== null || status === 'disconnected'}
                  >
                    محاكاة الانقطاع
                  </Button>
                </CardContent>
              </Card>
            </section>
          ) : null}
        </>
      )}
      {!loading && !error && !connection ? (
        <Card>
          <CardContent>
            <EmptyState
              icon="whatsapp"
              title="ما فيه بيانات اتصال"
              description="لم يتم العثور على حالة اتصال واتساب لهذه المنشأة."
            />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

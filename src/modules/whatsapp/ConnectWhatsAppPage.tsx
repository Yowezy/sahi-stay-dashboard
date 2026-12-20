import { useEffect, useMemo, useState } from 'react';
import { useData } from '../../app/DataProvider';
import { useRepoQuery } from '../../app/useRepoQuery';
import { useToast } from '../../app/ToastProvider';
import { EmptyState, ErrorState, LoadingState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import { Alert, AlertDescription } from '../../components/ui/alert';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader } from '../../components/ui/card';
import { toArabicErrorMessage } from '../../data/api/errors';
import { riyadhDateAndTimeFromIso } from '../../data/time';
import type { WhatsAppConnectionStatus } from '../../data/types';
import { formatDateAr, formatTimeAr } from '../../shared/format';
import { WHATSAPP_STATUS_LABELS } from '../../shared/labels';
import { PairingQr } from './PairingQr';

const POLL_INTERVAL_MS = 15_000;

function formatConnectedAt(iso: string | null): string {
  if (!iso) return 'غير متوفر';
  const { date, time } = riyadhDateAndTimeFromIso(iso);
  if (!date) return 'غير متوفر';
  return `${formatDateAr(date)} — ${formatTimeAr(time)} بتوقيت الرياض`;
}

const STATUS_DESCRIPTION: Record<WhatsAppConnectionStatus, string> = {
  connected:
    'الرقم مرتبط بمحرك صاحي للشقق ويستقبل رسائل الضيوف ويرسل تأكيدات الحجز تلقائياً.',
  pending:
    'جلسة الربط مفتوحة وبانتظار مسح رمز QR من جوال المنشأة عبر واتساب > الأجهزة المرتبطة.',
  disconnected:
    'الرقم غير مرتبط حالياً. أنشئ رمز ربط جديد وامسحه من واتساب عشان يستقبل البوت رسائل الضيوف.',
};

const STATUS_BADGE_CLASS: Record<WhatsAppConnectionStatus, string> = {
  connected: 'border-[var(--brand-lime)]/40 bg-[var(--brand-lime)]/15 text-[var(--brand-lime)]',
  pending: 'border-amber-200/40 bg-amber-200/10 text-amber-100',
  disconnected: 'border-red-200/40 bg-red-200/10 text-red-100',
};

export function ConnectWhatsAppPage() {
  const { repositories, invalidate } = useData();
  const { toast } = useToast();
  const canManageDemo = repositories.capabilities.manageWhatsApp;
  const [pollTick, setPollTick] = useState(0);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPollTick((tick) => tick + 1);
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, []);

  const { data, loading, error, errorMessage } = useRepoQuery(
    () =>
      Promise.all([repositories.whatsapp.get(), repositories.settings.get()]).then(
        ([connection, settings]) => ({ connection, settings }),
      ),
    [pollTick],
  );

  const connection = data?.connection ?? null;
  const settings = data?.settings ?? null;
  const status = connection?.status ?? 'disconnected';
  const phoneNumber = connection?.phoneNumber || settings?.whatsappNumber || '';
  const qrPayload = useMemo(
    () => connection?.qrPayload ?? connection?.pairingCode ?? 'sahi-stay-pending-pairing',
    [connection],
  );

  async function runAction(key: string, action: () => Promise<void>, successMessage: string) {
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

  function handleRefreshPairing() {
    void runAction(
      'pairing',
      async () => {
        await repositories.whatsapp.refreshPairing();
      },
      'تم تجهيز جلسة ربط جديدة. امسح رمز QR من جوال المنشأة.',
    );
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
        description="اربط رقم واتساب المنشأة بمحرك صاحي للشقق عبر رمز QR وتابع حالة الاتصال المباشرة."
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
                  <p className="flex items-center gap-2 text-[11px] font-semibold text-[var(--brand-lime)]">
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
                  className={`h-auto px-3 py-1 text-[11px] font-semibold ${STATUS_BADGE_CLASS[status]}`}
                >
                  {WHATSAPP_STATUS_LABELS[status]}
                </Badge>
              </CardHeader>
              <CardContent className="flex flex-col gap-4 px-5">
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="border border-primary-foreground/15 bg-primary-foreground/5 p-3">
                    <dt className="text-[10px] text-primary-foreground/60">رقم واتساب المنشأة</dt>
                    <dd
                      className="mt-1 text-sm font-semibold"
                      dir={phoneNumber ? 'ltr' : undefined}
                    >
                      {phoneNumber || 'غير مرتبط'}
                    </dd>
                  </div>
                  <div className="border border-primary-foreground/15 bg-primary-foreground/5 p-3">
                    <dt className="text-[10px] text-primary-foreground/60">وقت الاتصال</dt>
                    <dd className="mt-1 text-xs font-semibold leading-6">
                      {status === 'connected'
                        ? formatConnectedAt(connection.connectedAt)
                        : 'ما فيه اتصال نشط'}
                    </dd>
                  </div>
                </dl>
                <p className="text-[11px] leading-5 text-primary-foreground/70">
                  {STATUS_DESCRIPTION[status]}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
                    onClick={() => {
                      invalidate();
                      toast('تم تحديث حالة الاتصال.');
                    }}
                    disabled={busyAction !== null}
                  >
                    <Icon name="refresh" size={14} />
                    تحديث الحالة
                  </Button>
                  {status !== 'connected' ? (
                    <Button
                      type="button"
                      size="sm"
                      className="bg-[var(--brand-lime)] text-primary hover:bg-[var(--brand-lime)]/90"
                      onClick={handleRefreshPairing}
                      disabled={busyAction !== null}
                    >
                      <Icon name="qr" size={14} />
                      {busyAction === 'pairing'
                        ? 'جاري التجهيز…'
                        : status === 'pending'
                          ? 'إنشاء رمز ربط جديد'
                          : 'بدء الربط بواتساب'}
                    </Button>
                  ) : null}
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

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
            <section aria-label="رمز QR للربط">
              <Card className="h-full gap-4 py-4">
                <CardHeader className="px-4">
                  <h2 className="card-title font-heading text-sm font-semibold">
                    رمز QR للربط
                  </h2>
                  <p className="card-subtitle mt-1 text-[11px] leading-5 text-muted-foreground">
                    {status === 'connected'
                      ? 'الجهاز مرتبط حالياً. ما تحتاج رمز QR جديد.'
                      : status === 'pending'
                        ? 'امسح الرمز من تطبيق واتساب في جوال المنشأة.'
                        : 'الرمز يظهر هنا بعد بدء جلسة الربط.'}
                  </p>
                </CardHeader>
                <CardContent className="flex flex-col items-center gap-3 px-4">
                  {status === 'connected' ? (
                    <div
                      className="flex min-h-52 w-full flex-col items-center justify-center gap-2 border border-emerald-200 bg-emerald-50 px-4 py-6 text-center text-emerald-900"
                      role="status"
                    >
                      <Icon name="confirm" size={36} />
                      <strong className="font-heading text-sm font-semibold">
                        واتساب مرتبط ويعمل
                      </strong>
                      <span className="text-[11px] leading-5 text-emerald-800">
                        الرسائل الواردة تصل للبوت مباشرة.
                      </span>
                    </div>
                  ) : (
                    <>
                      <div
                        className={
                          status === 'pending'
                            ? 'w-full max-w-[220px] border border-border bg-white p-3'
                            : 'w-full max-w-[220px] border border-dashed border-border bg-muted/30 p-3'
                        }
                      >
                        <PairingQr payload={qrPayload} muted={status === 'disconnected'} />
                      </div>
                      {status === 'pending' && connection.pairingCode ? (
                        <div className="flex flex-col items-center gap-1 text-center">
                          <span className="text-[11px] text-muted-foreground">رمز الربط</span>
                          <strong
                            className="border border-border bg-muted/50 px-3 py-1 font-mono text-xs font-semibold"
                            dir="ltr"
                          >
                            {connection.pairingCode}
                          </strong>
                        </div>
                      ) : (
                        <p className="text-center text-[11px] leading-5 text-muted-foreground">
                          اضغط «بدء الربط بواتساب» لتجهيز رمز جديد.
                        </p>
                      )}
                    </>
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
                  <p className="card-subtitle mt-1 text-[11px] leading-5 text-muted-foreground">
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
                      اختر <strong>ربط جهاز</strong> ووجّه الكاميرا إلى رمز QR الظاهر في هذه
                      الصفحة.
                    </li>
                    <li>
                      انتظر ظهور رسالة تأكيد الربط في الجوال؛ راح تتحدث حالة الاتصال هنا تلقائياً
                      خلال لحظات.
                    </li>
                    <li>
                      أرسل رسالة تجريبية من رقم ثاني وتأكد أن البوت يرد برسالة الترحيب ويسأل عن
                      تاريخ الوصول والمغادرة.
                    </li>
                  </ol>
                  <p className="mt-4 border border-border bg-muted/40 px-3.5 py-2.5 text-[11px] leading-5 text-muted-foreground">
                    لا تشارك رمز QR أو رمز الربط مع أي أحد. الرمز يفتح جلسة واتساب المنشأة ويجب
                    أن يُمسح من الجوال المسؤول فقط.
                  </p>
                  {settings ? (
                    <dl className="mt-3 grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-2">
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

          {canManageDemo ? (
            <section aria-label="أدوات العرض التجريبي">
              <Card className="gap-3 border-dashed py-4">
                <CardHeader className="px-4">
                  <h2 className="card-title font-heading text-sm font-semibold">
                    محاكاة حالة الاتصال (عرض تجريبي)
                  </h2>
                  <p className="card-subtitle mt-1 text-[11px] leading-5 text-muted-foreground">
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

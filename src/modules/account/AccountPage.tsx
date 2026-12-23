import { useAuthOptional } from '../../app/AuthProvider';
import { useData } from '../../app/DataProvider';
import { useRepoQuery } from '../../app/useRepoQuery';
import { EmptyState, ErrorState, LoadingState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import { Badge } from '../../components/ui/badge';
import { Card, CardContent } from '../../components/ui/card';
import type { ApiRole } from '../../data/api/types';
import { riyadhDateFromIso } from '../../data/time';
import { formatDateAr, formatNumber } from '../../shared/format';
import { SUBSCRIPTION_STATUS_LABELS } from '../../shared/labels';
import { cn } from '@/lib/utils';

const ACCOUNT_ROLE_LABELS: Record<ApiRole, string> = {
  owner: 'صاحب حساب المنشأة',
  reception: 'حساب الاستقبال',
  platform_admin: 'مدير المنصة',
};

function InfoStrip({
  label,
  tone = 'muted',
  children,
}: {
  label: string;
  tone?: 'muted' | 'warning';
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        'info-strip flex items-start gap-2.5 border px-3.5 py-3 text-xs leading-6',
        tone === 'warning'
          ? 'border-amber-200 bg-amber-50 text-amber-950'
          : 'border-border bg-muted/40 text-foreground',
      )}
      data-tone={tone}
      aria-label={label}
    >
      <Icon name="warning" size={17} className="mt-1 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1 [&_strong]:font-semibold">{children}</div>
    </section>
  );
}

export function AccountPage() {
  const { repositories, invalidate } = useData();
  const auth = useAuthOptional();
  const roleLabel = auth?.session ? ACCOUNT_ROLE_LABELS[auth.session.role] : null;
  const { data, loading, error, errorMessage } = useRepoQuery(
    () => repositories.subscription.get().then((subscription) => ({ subscription })),
    [],
  );

  const subscription = data?.subscription ?? null;
  const lockEndDate = subscription?.priceLockedUntil
    ? riyadhDateFromIso(subscription.priceLockedUntil)
    : '';
  const trialEndDate = subscription?.trialEndsAt
    ? riyadhDateFromIso(subscription.trialEndsAt)
    : '';

  return (
    <div className="page flex flex-col gap-5">
      <PageHeader
        eyebrow="الحساب والباقة"
        title="الحساب"
        description="بيانات الحساب والاشتراك. العرض للاطلاع فقط، والدفع يتم خارج المنصة."
      />

      {loading && !subscription ? (
        <LoadingState />
      ) : error || !subscription ? (
        <ErrorState onRetry={() => invalidate()} message={errorMessage ?? undefined} />
      ) : (
        <>
          <section aria-label="تسجيل الدخول">
            <Card className="py-4">
              <CardContent className="flex items-start gap-3">
                <span
                  className="sub-detail-icon grid size-10 shrink-0 place-items-center bg-muted text-foreground"
                  aria-hidden="true"
                >
                  <Icon name="account" size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <span className="sub-detail-label block text-[10px] text-muted-foreground">
                    تسجيل الدخول
                  </span>
                  <strong className="sub-detail-value mt-0.5 block break-words text-xs font-semibold">
                    {roleLabel ?? 'وضع البيانات التجريبية — بدون تسجيل دخول'}
                  </strong>
                  <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                    {roleLabel
                      ? 'الجلسة تنتهي تلقائياً عند إغلاق التبويب. تسجيل الخروج متاح من القائمة الجانبية.'
                      : 'البيانات التجريبية محفوظة محلياً على هذا الجهاز.'}
                  </p>
                </div>
              </CardContent>
            </Card>
          </section>

          <section aria-label="تفاصيل الاشتراك">
            <Card className="sub-hero gap-5 border-0 bg-primary py-5 text-primary-foreground ring-0 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 px-4 sm:px-0">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-[11px] font-semibold text-[var(--brand-lime)]">
                    <span
                      className="size-2 shrink-0 bg-[var(--brand-lime)]"
                      aria-hidden="true"
                    />
                    تفاصيل الاشتراك
                  </p>
                  <h2 className="sub-plan-name mt-2 font-heading text-2xl font-bold leading-tight sm:text-3xl">
                    {subscription.planName}
                  </h2>
                </div>
                <Badge
                  variant="outline"
                  className={cn(
                    'sub-status h-auto shrink-0 border-primary-foreground/30 px-3 py-1 text-[11px] font-semibold text-primary-foreground',
                    subscription.status === 'trial' &&
                      'border-[var(--brand-lime)]/50 bg-[var(--brand-lime)]/15 text-[var(--brand-lime)]',
                    subscription.status === 'past_due' &&
                      'border-amber-300/40 bg-amber-300/10 text-amber-200',
                    subscription.status === 'cancelled' &&
                      'border-red-300/40 bg-red-300/10 text-red-200',
                  )}
                >
                  {SUBSCRIPTION_STATUS_LABELS[subscription.status]}
                </Badge>
              </div>

              <div className="flex flex-col gap-2 px-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:px-0">
                <div className="sub-price flex items-baseline gap-2">
                  {subscription.monthlyPriceSar !== null ? (
                    <>
                      <strong className="sub-amount font-heading text-4xl font-bold leading-none text-[var(--brand-lime)] sm:text-5xl">
                        {formatNumber(subscription.monthlyPriceSar)}
                      </strong>
                      <span className="sub-currency text-xs text-primary-foreground/80">
                        ر.س / شهرياً
                      </span>
                    </>
                  ) : (
                    <strong className="sub-amount font-heading text-2xl font-bold leading-none text-[var(--brand-lime)] sm:text-3xl">
                      السعر غير محدد
                    </strong>
                  )}
                </div>
                <p className="sub-price-note max-w-xs text-[11px] leading-5 text-primary-foreground/70">
                  {lockEndDate
                    ? `السعر مثبت حتى ${formatDateAr(lockEndDate)}.`
                    : subscription.lockedMonths !== null
                      ? `مدة التثبيت ${formatNumber(subscription.lockedMonths)} شهراً.`
                      : 'مدة التثبيت غير محددة.'}
                </p>
              </div>

              <dl className="sub-terms mx-4 grid grid-cols-1 divide-y border border-primary-foreground/15 sm:mx-0 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:rtl:divide-x-reverse">
                <div className="sub-term px-3.5 py-3">
                  <dt className="text-[10px] text-primary-foreground/60">الدفع المقدّم</dt>
                  <dd className="mt-1.5 text-xs font-semibold leading-6">
                    {subscription.upfrontMonths !== null &&
                    subscription.upfrontTotalSar !== null
                      ? `${formatNumber(subscription.upfrontMonths)} أشهر مقدماً · ${formatNumber(subscription.upfrontTotalSar)} ر.س`
                      : subscription.upfrontTotalSar !== null
                        ? `${formatNumber(subscription.upfrontTotalSar)} ر.س`
                        : subscription.upfrontMonths !== null
                          ? `${formatNumber(subscription.upfrontMonths)} أشهر مقدماً`
                          : 'غير محدد'}
                  </dd>
                </div>
                <div className="sub-term px-3.5 py-3">
                  <dt className="text-[10px] text-primary-foreground/60">رسوم التأسيس</dt>
                  <dd className="mt-1.5 text-xs font-semibold leading-6">
                    {subscription.setupFeeWaived === true
                      ? 'ملغاة ضمن العرض التأسيسي'
                      : subscription.setupFeeWaived === false
                        ? 'تُحتسب حسب الاتفاق'
                        : 'غير محددة'}
                  </dd>
                </div>
                <div className="sub-term px-3.5 py-3">
                  <dt className="text-[10px] text-primary-foreground/60">مدة التثبيت</dt>
                  <dd className="mt-1.5 text-xs font-semibold leading-6">
                    {subscription.lockedMonths !== null
                      ? `${formatNumber(subscription.lockedMonths)} شهراً بسعر ثابت`
                      : 'غير محددة'}
                    {subscription.nextRenewalAt
                      ? ` · التجديد ${formatDateAr(subscription.nextRenewalAt, { weekday: false })}`
                      : ''}
                  </dd>
                </div>
              </dl>
            </Card>
          </section>

          {subscription.status === 'trial' && trialEndDate ? (
            <section
              className="info-strip flex items-start gap-2.5 border border-border bg-muted/40 px-3.5 py-3 text-xs leading-6"
              aria-label="حالة التجربة المجانية"
            >
              <Icon name="clock" size={18} className="mt-0.5 shrink-0 text-muted-foreground" />
              <p className="min-w-0 flex-1">
                <strong>الاشتراك في فترة تجريبية.</strong>{' '}
                <span>تنتهي في {formatDateAr(trialEndDate)} بتوقيت الرياض.</span>
              </p>
            </section>
          ) : null}

          {subscription.status === 'past_due' ? (
            <InfoStrip label="تنبيه السداد" tone="warning">
              <p>
                <strong>الاشتراك متأخر السداد.</strong> يتم ترتيب الدفع خارج المنصة عبر فريق
                صاحي للشقق (تحويل بنكي أو رابط دفع).
              </p>
            </InfoStrip>
          ) : null}

          {subscription.status === 'cancelled' ? (
            <InfoStrip label="تنبيه الإلغاء" tone="warning">
              <p>
                <strong>الاشتراك ملغى.</strong> لتجديد الخدمة تواصل مع فريق صاحي للشقق.
              </p>
            </InfoStrip>
          ) : null}

          <section
            className="sub-details-grid grid grid-cols-1 gap-3 sm:grid-cols-3"
            aria-label="حالة الاشتراك"
          >
            <Card className="sub-detail-card py-4">
              <CardContent className="flex items-center gap-3">
                <span
                  className="sub-detail-icon grid size-10 shrink-0 place-items-center bg-muted text-foreground"
                  aria-hidden="true"
                >
                  <Icon name="check" size={18} />
                </span>
                <div className="min-w-0">
                  <span className="sub-detail-label block text-[10px] text-muted-foreground">
                    حالة الاشتراك
                  </span>
                  <strong className="sub-detail-value mt-0.5 block break-words text-xs font-semibold">
                    {SUBSCRIPTION_STATUS_LABELS[subscription.status]}
                  </strong>
                </div>
              </CardContent>
            </Card>
            <Card className="sub-detail-card py-4">
              <CardContent className="flex items-center gap-3">
                <span
                  className="sub-detail-icon grid size-10 shrink-0 place-items-center bg-muted text-foreground"
                  aria-hidden="true"
                >
                  <Icon name="calendar" size={18} />
                </span>
                <div className="min-w-0">
                  <span className="sub-detail-label block text-[10px] text-muted-foreground">
                    تاريخ البدء
                  </span>
                  <strong className="sub-detail-value middle mt-0.5 block break-words text-xs font-semibold">
                    {subscription.startedAt
                      ? formatDateAr(subscription.startedAt)
                      : trialEndDate
                        ? `نهاية التجربة ${formatDateAr(trialEndDate)}`
                        : 'غير محدد'}
                  </strong>
                </div>
              </CardContent>
            </Card>
            <Card className="sub-detail-card py-4">
              <CardContent className="flex items-center gap-3">
                <span
                  className="sub-detail-icon grid size-10 shrink-0 place-items-center bg-muted text-foreground"
                  aria-hidden="true"
                >
                  <Icon name="account" size={18} />
                </span>
                <div className="min-w-0">
                  <span className="sub-detail-label block text-[10px] text-muted-foreground">
                    تثبيت السعر
                  </span>
                  <strong className="sub-detail-value middle mt-0.5 block break-words text-xs font-semibold">
                    {lockEndDate
                      ? `مثبت حتى ${formatDateAr(lockEndDate)}`
                      : subscription.lockedMonths !== null
                        ? `مثبت ${formatNumber(subscription.lockedMonths)} شهراً`
                        : 'غير محدد'}
                  </strong>
                </div>
              </CardContent>
            </Card>
          </section>

          <InfoStrip label="ملاحظة الفوترة">
            <p>
              <strong>الاشتراك للعرض فقط.</strong> لا توجد بوابة دفع إلكتروني داخل اللوحة، ولا يتم
              إدخال بيانات بطاقات هنا. الدفع يتم خارج المنصة عبر فريق صاحي للشقق (تحويل بنكي أو رابط
              دفع).
            </p>
          </InfoStrip>
        </>
      )}

      {!loading && !error && !subscription ? (
        <Card>
          <CardContent>
            <EmptyState
              icon="account"
              title="ما فيه اشتراك"
              description="لم يتم العثور على بيانات اشتراك لهذه المنشأة."
            />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

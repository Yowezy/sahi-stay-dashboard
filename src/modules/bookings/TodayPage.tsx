import { lazy, Suspense, useMemo, useState } from 'react';
import { useData } from '../../app/DataProvider';
import { useRepoQuery } from '../../app/useRepoQuery';
import { useToast } from '../../app/ToastProvider';
import { EmptyState, ErrorState, LoadingState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import { StatusBadge } from '../../components/StatusBadge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader } from '../../components/ui/card';
import { toArabicErrorMessage } from '../../data/api/errors';
import { todayRiyadh } from '../../data/time';
import type { Booking } from '../../data/types';
import { formatDateAr, formatDateRangeAr, formatDateTimeAr, formatNights, formatSar } from '../../shared/format';
import { CONFIRMATION_DELIVERY_LABELS, PAYMENT_STATUS_LABELS } from '../../shared/labels';
import { sortBookings } from './bookingRules';

const BookingFormModal = lazy(() =>
  import('./BookingFormModal').then((module) => ({ default: module.BookingFormModal })),
);

interface DayBookingItemProps {
  booking: Booking;
  canConfirm: boolean;
  confirming: boolean;
  onConfirm: (booking: Booking) => void;
}

function PaymentProofLink({ booking }: { booking: Booking }) {
  if (!booking.paymentProofUrl) return null;
  return (
    <a
      href={booking.paymentProofUrl}
      target="_blank"
      rel="noreferrer noopener"
      className="inline-flex shrink-0 items-center gap-2 border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground underline-offset-4 hover:underline"
      aria-label={`عرض إثبات دفع الحجز ${booking.reference}`}
    >
      <img
        src={booking.paymentProofUrl}
        alt={`إثبات تحويل الحجز ${booking.reference}`}
        className="h-9 w-12 object-cover"
        width={48}
        height={36}
      />
      <span>عرض الإثبات</span>
    </a>
  );
}

function DayBookingItem({ booking, canConfirm, confirming, onConfirm }: DayBookingItemProps) {
  return (
    <li className="day-item flex flex-col gap-3 border border-border bg-card p-3 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <strong className="text-sm font-semibold">{booking.guestName}</strong>
            <StatusBadge status={booking.status} />
          </div>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
            <span dir="ltr">{booking.guestPhone}</span> · {booking.apartmentName}
          </p>
        </div>
        <span className="day-ref shrink-0 text-[11px] text-muted-foreground" dir="ltr">
          {booking.reference}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] leading-5 text-muted-foreground">
        <span>{formatDateRangeAr(booking.checkIn, booking.checkOut)}</span>
        <span aria-hidden="true">·</span>
        <span>{formatNights(booking.nights)}</span>
        <span aria-hidden="true">·</span>
        <strong className="font-semibold text-foreground">{formatSar(booking.totalSar)}</strong>
        {booking.coordinatorName ? (
          <>
            <span aria-hidden="true">·</span>
            <span>المنسق: {booking.coordinatorName}</span>
          </>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] leading-5 text-muted-foreground">
        <span>الدفع: {PAYMENT_STATUS_LABELS[booking.paymentStatus]}</span>
        {booking.status === 'awaiting-payment' && booking.holdExpiresAt ? (
          <>
            <span aria-hidden="true">·</span>
            <span>ينتهي التثبيت: {formatDateTimeAr(booking.holdExpiresAt)}</span>
          </>
        ) : null}
        {booking.confirmationDelivery ? (
          <>
            <span aria-hidden="true">·</span>
            <span>{CONFIRMATION_DELIVERY_LABELS[booking.confirmationDelivery]}</span>
          </>
        ) : null}
      </div>

      {booking.notes ? (
        <p className="text-[11px] leading-5 text-muted-foreground">{booking.notes}</p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {booking.status === 'awaiting-payment' && canConfirm ? (
          <Button
            type="button"
            size="sm"
            className="booking-confirm-button"
            onClick={() => onConfirm(booking)}
            disabled={confirming}
            aria-label={`تأكيد دفع الحجز ${booking.reference}`}
          >
            <Icon name="confirm" size={14} />
            {confirming ? 'جاري التأكيد…' : 'تأكيد الدفع'}
          </Button>
        ) : null}
        {booking.status === 'awaiting-payment' && canConfirm ? <PaymentProofLink booking={booking} /> : null}
      </div>
    </li>
  );
}

export function TodayPage() {
  const { repositories, invalidate } = useData();
  const { toast } = useToast();
  const today = todayRiyadh();
  const canConfirm = repositories.capabilities.updateBookingStatus;
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const { data, loading, error, errorMessage } = useRepoQuery(
    () =>
      Promise.all([
        repositories.bookings.list(),
        repositories.apartments.list(),
        repositories.coordinators.list(),
      ]).then(([bookings, apartments, coordinators]) => ({ bookings, apartments, coordinators })),
    [],
  );

  const bookings = data?.bookings ?? [];
  const apartments = data?.apartments ?? [];
  const coordinators = data?.coordinators ?? [];

  const summary = useMemo(() => {
    const sorted = sortBookings(bookings);
    const arrivals = sorted.filter(
      (booking) =>
        booking.checkIn === today &&
        booking.status !== 'cancelled' &&
        booking.status !== 'expired',
    );
    const departures = sorted.filter(
      (booking) =>
        booking.checkOut === today &&
        booking.status !== 'cancelled' &&
        booking.status !== 'expired',
    );
    const staying = sorted.filter(
      (booking) =>
        booking.status === 'confirmed' &&
        booking.checkIn <= today &&
        today < booking.checkOut,
    );
    const awaiting = sorted.filter((booking) => booking.status === 'awaiting-payment');
    return {
      arrivals,
      departures,
      staying,
      awaiting,
      awaitingCount: awaiting.length,
    };
  }, [bookings, today]);

  async function handleConfirm(booking: Booking) {
    if (!canConfirm || confirmingId) return;
    setConfirmingId(booking.id);
    try {
      await repositories.bookings.confirm(booking.id);
      toast(`تم تأكيد دفع الحجز ${booking.reference} — الحجز مؤكد الآن.`);
      invalidate();
    } catch (caught) {
      toast(toArabicErrorMessage(caught), 'error');
    } finally {
      setConfirmingId(null);
    }
  }

  const stats = [
    { label: 'وصول اليوم', value: summary.arrivals.length, icon: 'today' as const },
    { label: 'مغادرة اليوم', value: summary.departures.length, icon: 'calendar' as const },
    { label: 'مقيمون الآن', value: summary.staying.length, icon: 'apartments' as const },
    { label: 'بانتظار الدفع', value: summary.awaitingCount, icon: 'money' as const },
  ];

  return (
    <div className="today-page page flex flex-col gap-5">
      <PageHeader
        eyebrow="نظرة اليوم"
        title="اليوم"
        description={`وصول اليوم ومغادرته والمقيمون الآن في الشقق — ${formatDateAr(today)} بتوقيت الرياض.`}
        actions={
          <>
            {canConfirm ? (
              <Button
                type="button"
                onClick={() => setFormOpen(true)}
                disabled={apartments.length === 0}
              >
                <Icon name="plus" size={16} />
                حجز جديد
              </Button>
            ) : null}
            <a
              href="#/bookings"
              className="inline-flex min-h-8 items-center gap-1 border border-border px-3 text-xs font-medium transition-colors hover:bg-muted"
            >
              كل الحجوزات
              <span aria-hidden="true">←</span>
            </a>
          </>
        }
      />

      {loading && !data ? (
        <LoadingState />
      ) : error || !data ? (
        <ErrorState onRetry={() => invalidate()} message={errorMessage ?? undefined} />
      ) : (
        <>
          <section className="stat-grid grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="ملخص اليوم">
            {stats.map((stat) => (
              <Card key={stat.label} className="stat-card py-4">
                <CardContent className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="card-subtitle block text-[11px] text-muted-foreground">
                      {stat.label}
                    </span>
                    <strong className="stat-number mt-1 block font-heading text-3xl font-bold leading-none">
                      {stat.value}
                    </strong>
                  </div>
                  <span
                    className="grid size-10 shrink-0 place-items-center bg-muted text-foreground"
                    aria-hidden="true"
                  >
                    <Icon name={stat.icon} size={20} />
                  </span>
                </CardContent>
              </Card>
            ))}
          </section>

          <div className="day-columns grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section aria-label="وصول اليوم">
              <Card className="h-full gap-3 py-4">
                <CardHeader className="flex flex-row items-center justify-between gap-2 px-4">
                  <h2 className="card-title font-heading text-sm font-semibold">وصول اليوم</h2>
                  <span className="text-[11px] text-muted-foreground">
                    {summary.arrivals.length} حجز
                  </span>
                </CardHeader>
                <CardContent className="px-4">
                  {summary.arrivals.length === 0 ? (
                    <EmptyState
                      compact
                      icon="today"
                      title="ما فيه وصول اليوم"
                      description="ما فيه حجوزات وصولها اليوم."
                    />
                  ) : (
                    <ul className="flex flex-col gap-3" role="list">
                      {summary.arrivals.map((booking) => (
                        <DayBookingItem
                          key={booking.id}
                          booking={booking}
                          canConfirm={canConfirm}
                          confirming={confirmingId === booking.id}
                          onConfirm={handleConfirm}
                        />
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </section>

            <section aria-label="مغادرة اليوم">
              <Card className="h-full gap-3 py-4">
                <CardHeader className="flex flex-row items-center justify-between gap-2 px-4">
                  <h2 className="card-title font-heading text-sm font-semibold">مغادرة اليوم</h2>
                  <span className="text-[11px] text-muted-foreground">
                    {summary.departures.length} حجز
                  </span>
                </CardHeader>
                <CardContent className="px-4">
                  {summary.departures.length === 0 ? (
                    <EmptyState
                      compact
                      icon="calendar"
                      title="ما فيه مغادرة اليوم"
                      description="ما فيه حجوزات تنتهي اليوم."
                    />
                  ) : (
                    <ul className="flex flex-col gap-3" role="list">
                      {summary.departures.map((booking) => (
                        <DayBookingItem
                          key={booking.id}
                          booking={booking}
                          canConfirm={canConfirm}
                          confirming={confirmingId === booking.id}
                          onConfirm={handleConfirm}
                        />
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </section>

            <section aria-label="المقيمون الآن">
              <Card className="h-full gap-3 py-4">
                <CardHeader className="flex flex-row items-center justify-between gap-2 px-4">
                  <h2 className="card-title font-heading text-sm font-semibold">المقيمون الآن</h2>
                  <span className="text-[11px] text-muted-foreground">
                    {summary.staying.length} ضيف
                  </span>
                </CardHeader>
                <CardContent className="px-4">
                  {summary.staying.length === 0 ? (
                    <EmptyState
                      compact
                      icon="apartments"
                      title="ما فيه ضيوف حالياً"
                      description="ما فيه إقامات مؤكدة نشطة اليوم."
                    />
                  ) : (
                    <ul className="flex flex-col gap-3" role="list">
                      {summary.staying.map((booking) => (
                        <DayBookingItem
                          key={booking.id}
                          booking={booking}
                          canConfirm={canConfirm}
                          confirming={confirmingId === booking.id}
                          onConfirm={handleConfirm}
                        />
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </section>

            <section aria-label="بانتظار الدفع">
              <Card className="h-full gap-3 py-4">
                <CardHeader className="flex flex-row items-center justify-between gap-2 px-4">
                  <h2 className="card-title font-heading text-sm font-semibold">
                    بانتظار تأكيد الدفع
                  </h2>
                  <span className="text-[11px] text-muted-foreground">
                    {summary.awaiting.length} حجز
                  </span>
                </CardHeader>
                <CardContent className="px-4">
                  {summary.awaiting.length === 0 ? (
                    <EmptyState
                      compact
                      icon="money"
                      title="ما فيه حجوزات بانتظار الدفع"
                      description="كل الحجوزات النشطة مؤكدة."
                    />
                  ) : (
                    <ul className="flex flex-col gap-3" role="list">
                      {summary.awaiting.map((booking) => (
                        <DayBookingItem
                          key={booking.id}
                          booking={booking}
                          canConfirm={canConfirm}
                          confirming={confirmingId === booking.id}
                          onConfirm={handleConfirm}
                        />
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </section>
          </div>
        </>
      )}

      {formOpen ? (
        <Suspense fallback={null}>
          <BookingFormModal
            apartments={apartments}
            coordinators={coordinators}
            bookings={bookings}
            onClose={() => setFormOpen(false)}
          />
        </Suspense>
      ) : null}
    </div>
  );
}

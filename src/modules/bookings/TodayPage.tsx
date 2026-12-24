import { useEffect, useMemo, useState } from 'react';
import { useData } from '../../app/DataProvider';
import { navigateHash, useHashParams } from '../../app/useHashRoute';
import { useRepoQuery } from '../../app/useRepoQuery';
import { EmptyState, ErrorState, LoadingState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import { StatusBadge } from '../../components/StatusBadge';
import { Button } from '../../components/ui/button';
import { Alert, AlertAction, AlertDescription, AlertTitle } from '../../components/ui/alert';
import { Badge } from '../../components/ui/badge';
import { Card, CardContent, CardHeader } from '../../components/ui/card';
import { todayRiyadh } from '../../data/time';
import type { Booking } from '../../data/types';
import { bookingStatusPresentation } from '../../shared/bookingStatusPresentation';
import { formatDateAr, formatDateRangeAr, formatDateTimeAr, formatNights, formatNumber, formatSar } from '../../shared/format';
import { BookingDetailDrawer } from './BookingDetailDrawer';
import { BookingFormModal } from './BookingFormModal';
import { needsAction } from './bookingFilters';
import { sortBookings } from './bookingRules';
import { confirmationQueue, needsConfirmation } from './confirmationQueue';

function BookingRow({ booking, onOpen }: { booking: Booking; onOpen: (b: Booking) => void }) {
  const p = bookingStatusPresentation(booking);
  return (
    <li>
      <button type="button" onClick={() => onOpen(booking)} aria-label={`تفاصيل حجز ${booking.guestName} ${booking.reference}`}
        className="day-item flex w-full flex-col gap-2 border border-border bg-card p-3 text-start transition-colors hover:bg-muted/40 sm:p-4">
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex flex-wrap items-center gap-2"><strong className="text-sm font-semibold">{booking.guestName}</strong>
            <StatusBadge status={booking.status} label={p.primaryLabel} tone={p.tone} /></span>
          <span className="text-[11px] text-muted-foreground" dir="ltr">{booking.reference}</span>
        </span>
        <span className="today-row-meta text-[11px] leading-5 text-muted-foreground">
          <span className="block truncate">{booking.apartmentName}</span>
          <span className="block"><bdi>{formatDateRangeAr(booking.checkIn, booking.checkOut)}</bdi> · {formatNights(booking.nights)} · <strong className="font-semibold text-foreground">{formatSar(booking.totalSar)}</strong></span>
          {booking.coordinatorName ? <span className="block truncate">المنسق: {booking.coordinatorName}</span> : null}
        </span>
        {p.secondaryLabel || (p.showHoldExpiry && booking.holdExpiresAt) ? (
          <span className="text-[11px] leading-5 text-muted-foreground">
            {p.secondaryLabel ?? ''}{p.secondaryLabel && p.showHoldExpiry && booking.holdExpiresAt ? ' · ' : ''}
            {p.showHoldExpiry && booking.holdExpiresAt ? `ينتهي التثبيت: ${formatDateTimeAr(booking.holdExpiresAt)}` : ''}
          </span>) : null}
      </button>
    </li>
  );
}

function Section({ label, title, countLabel, bookings, emptyTitle, emptyDesc, onOpen }: {
  label: string; title: string; countLabel: string; bookings: Booking[]; emptyTitle: string; emptyDesc: string; onOpen: (b: Booking) => void;
}) {
  return (
    <section aria-label={label}>
      <Card className="h-full gap-3 py-4">
        <CardHeader className="flex flex-row items-center justify-between gap-2 px-4">
          <h2 className="card-title font-heading text-sm font-semibold">{title}</h2>
          <Badge variant="secondary">{countLabel}</Badge>
        </CardHeader>
        <CardContent className="px-4">
          {bookings.length === 0
            ? <EmptyState compact icon="today" title={emptyTitle} description={emptyDesc} />
            : <ul className="flex flex-col gap-3" role="list">{bookings.map((b) => <BookingRow key={b.id} booking={b} onOpen={onOpen} />)}</ul>}
        </CardContent>
      </Card>
    </section>
  );
}

export function TodayPage() {
  const { repositories, invalidate } = useData();
  const { params } = useHashParams();
  const today = todayRiyadh();
  const canWrite = repositories.capabilities.updateBookingStatus;
  const [formOpen, setFormOpen] = useState(false);
  const selectedId = params.get('booking');
  const { data, loading, error, errorMessage } = useRepoQuery(
    () => Promise.all([repositories.bookings.list(), repositories.apartments.list(), repositories.coordinators.list(), repositories.settings.get()])
      .then(([bookings, apartments, coordinators, settings]) => ({ bookings, apartments, coordinators, settings })),
    [],
  );
  const bookings = data?.bookings ?? [];
  const apartments = data?.apartments ?? [];
  const coordinators = data?.coordinators ?? [];
  const summary = useMemo(() => {
    const sorted = sortBookings(bookings);
    const queue = confirmationQueue(bookings);
    const action = sorted.filter((b) => needsAction(b, today) && !needsConfirmation(b));
    const used = new Set([...queue.map((b) => b.id), ...action.map((b) => b.id)]);
    const arrivals = sorted.filter((b) => !used.has(b.id) && b.checkIn === today && b.status === 'confirmed');
    arrivals.forEach((b) => used.add(b.id));
    const departures = sorted.filter((b) => !used.has(b.id) && b.checkOut === today && b.status === 'confirmed');
    departures.forEach((b) => used.add(b.id));
    const staying = sorted.filter((b) => !used.has(b.id) && b.status === 'confirmed' && b.checkIn <= today && today < b.checkOut);
    const occupiedIds = new Set(bookings.filter((b) => b.status === 'confirmed' && b.checkIn <= today && today < b.checkOut).map((b) => b.apartmentId));
    const blockedTonight = apartments.filter((a) => a.blockedDates.includes(today) && !occupiedIds.has(a.id)).length;
    return { queue, action, arrivals, departures, staying, occupied: occupiedIds.size,
      availableTonight: Math.max(0, apartments.length - occupiedIds.size - blockedTonight) };
  }, [bookings, apartments, today]);
  const selected = bookings.find((b) => b.id === selectedId) ?? null;
  const whatsappStatus = data?.settings.whatsappStatus;
  // Only an explicit disconnected state is an action item. Unknown is a
  // checking state and connecting/pending is transient after relink; neither
  // may render as a disconnected alarm.
  const whatsappAlert = canWrite && whatsappStatus === 'disconnected';
  const whatsappChecking = canWrite && (whatsappStatus === 'unknown' ||
    whatsappStatus === 'connecting' || whatsappStatus === 'pending');
  useEffect(() => {
    if (!whatsappStatus || whatsappStatus === 'connected') return;
    const timer = window.setInterval(() => invalidate(), 10_000);
    return () => window.clearInterval(timer);
  }, [whatsappStatus, invalidate]);
  const openBooking = (b: Booking) => navigateHash(`/today?booking=${encodeURIComponent(b.id)}`);
  const stats = [
    canWrite
      ? { label: 'بانتظار التأكيد', value: summary.queue.length, icon: 'proof' as const, href: '#/confirmation' }
      : { label: 'يحتاج إجراء', value: summary.action.length, icon: 'proof' as const, href: '#/bookings?chip=needs-action' },
    { label: 'وصول اليوم', value: summary.arrivals.length, icon: 'today' as const, href: '#/bookings?chip=arrivals-today' },
    { label: 'مغادرة اليوم', value: summary.departures.length, icon: 'calendar' as const, href: '#/bookings?chip=departures-today' },
    { label: 'إشغال الليلة', value: summary.occupied, icon: 'apartments' as const, href: '#/calendar' },
  ];
  return (
    <div className="today-page page flex flex-col gap-5">
      <PageHeader eyebrow="نظرة اليوم" title="اليوم"
        description={`يحتاج إجراء أولًا، ثم وصول اليوم ومغادرته والمقيمون الآن — ${formatDateAr(today)} بتوقيت الرياض.`}
        actions={<>
          {canWrite ? <Button type="button" onClick={() => setFormOpen(true)} disabled={apartments.length === 0}><Icon name="plus" size={16} />حجز جديد</Button> : null}
          <a href="#/bookings" className="inline-flex min-h-8 items-center gap-1 border border-border px-3 text-xs font-medium transition-colors hover:bg-muted">كل الحجوزات<span aria-hidden="true">←</span></a>
        </>} />
      {loading && !data ? <LoadingState /> : error || !data ? (
        <ErrorState onRetry={() => invalidate()} message={errorMessage ?? undefined} />
      ) : (<>
        <section aria-label="يحتاج إجراء">
          <Card className="gap-3 py-4">
            <CardHeader className="flex flex-row items-center justify-between gap-2 px-4">
              <h2 className="card-title font-heading text-sm font-semibold">يحتاج إجراء</h2>
              <Badge variant="secondary">{formatNumber(summary.queue.length + summary.action.length + (whatsappAlert ? 1 : 0))} عنصر</Badge>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 px-4">
              {canWrite && summary.queue.length > 0 ? (
                <a href="#/confirmation" className="flex flex-wrap items-center justify-between gap-2 border border-border bg-muted/40 p-4 transition-colors hover:bg-muted"
                  aria-label={`بانتظار التأكيد، ${formatNumber(summary.queue.length)} إثبات بانتظار قرارك`}>
                  <span className="flex items-center gap-2"><Icon name="proof" size={18} />
                    <strong className="text-sm font-semibold">بانتظار التأكيد</strong>
                    <span className="text-xs text-muted-foreground">{formatNumber(summary.queue.length)} إثبات وصل وينتظر قرارك</span></span>
                  <span className="text-xs font-semibold">مراجعة الإثباتات ←</span>
                </a>) : null}
              {whatsappAlert ? (
                <Alert className="p-4">
                  <Icon name="whatsapp" size={18} />
                  <AlertTitle className="text-sm font-semibold">واتساب غير متصل</AlertTitle>
                  <AlertDescription className="text-xs">رسائل الضيوف قد لا تصل أو تُرسل</AlertDescription>
                  <AlertAction><a href="#/connect-whatsapp" className="text-xs font-semibold underline-offset-4 hover:underline">فتح الربط ←</a></AlertAction>
                </Alert>) : null}
              {whatsappChecking ? (
                <Alert role="status" className="bg-muted/40 p-4">
                  <Icon name="whatsapp" size={18} />
                  <AlertTitle className="text-xs font-medium text-muted-foreground">{whatsappStatus === 'unknown' ? 'جاري التحقق من حالة واتساب…' : 'واتساب بانتظار الربط…'}</AlertTitle>
                </Alert>) : null}
              {summary.action.length > 0
                ? <ul className="flex flex-col gap-3" role="list">{summary.action.map((b) => <BookingRow key={b.id} booking={b} onOpen={openBooking} />)}</ul>
                : summary.queue.length === 0 && !whatsappAlert && !whatsappChecking
                  ? <EmptyState compact icon="confirm" title="لا شيء يحتاج إجراء" description="ما فيه إثباتات أو حجوزات تنتظر قرارك الآن." /> : null}
            </CardContent>
          </Card>
        </section>
        <section className="stat-grid grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="ملخص اليوم">
          {stats.map((stat) => (
            <a key={stat.label} href={stat.href} className="block" aria-label={`${stat.label}: ${formatNumber(stat.value)}`}>
              <Card className="stat-card py-4 transition-colors hover:bg-muted/40"><CardContent className="flex items-center justify-between gap-3">
                <div className="min-w-0"><span className="card-subtitle block text-[11px] text-muted-foreground">{stat.label}</span>
                  <strong className="stat-number mt-1 block font-heading text-3xl font-bold leading-none">{formatNumber(stat.value)}</strong></div>
                <span className="grid size-10 shrink-0 place-items-center bg-muted text-foreground" aria-hidden="true"><Icon name={stat.icon} size={20} /></span>
              </CardContent></Card>
            </a>))}
        </section>
        <p className="text-xs text-muted-foreground" role="status">
          إشغال الليلة: {formatNumber(summary.occupied)} من {formatNumber(apartments.length)} شقة · المتاح الليلة: {formatNumber(summary.availableTonight)}
        </p>
        <div className="day-columns grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Section label="وصول اليوم" title="وصول اليوم" countLabel={`${formatNumber(summary.arrivals.length)} حجز`} bookings={summary.arrivals}
            emptyTitle="ما فيه وصول اليوم" emptyDesc="ما فيه حجوزات مؤكدة وصولها اليوم خارج قسم يحتاج إجراء." onOpen={openBooking} />
          <Section label="مغادرة اليوم" title="مغادرة اليوم" countLabel={`${formatNumber(summary.departures.length)} حجز`} bookings={summary.departures}
            emptyTitle="ما فيه مغادرة اليوم" emptyDesc="ما فيه حجوزات مؤكدة تنتهي اليوم خارج قسم يحتاج إجراء." onOpen={openBooking} />
          <Section label="المقيمون الآن" title="المقيمون الآن" countLabel={`${formatNumber(summary.staying.length)} ضيف`} bookings={summary.staying}
            emptyTitle="ما فيه ضيوف حالياً" emptyDesc="ما فيه إقامات مؤكدة نشطة اليوم خارج الأقسام السابقة." onOpen={openBooking} />
        </div>
      </>)}
      <BookingDetailDrawer booking={selected} onClose={() => navigateHash('/today')} />
      {formOpen ? <BookingFormModal apartments={apartments} coordinators={coordinators} bookings={bookings} onClose={() => setFormOpen(false)} /> : null}
    </div>
  );
}

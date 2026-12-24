import { useEffect, useMemo, useRef, useState } from 'react';
import { useData } from '../../app/DataProvider';
import { navigateHash, useHashParams } from '../../app/useHashRoute';
import { useRepoQuery } from '../../app/useRepoQuery';
import { EmptyState, ErrorState, LoadingState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Card, CardContent } from '../../components/ui/card';
import { addDays, isValidDateString, todayRiyadh, weekdayOfDate } from '../../data/time';
import type { Booking } from '../../data/types';
import { WEEKDAY_AR, formatDateAr, formatNights, formatNumber, formatSar } from '../../shared/format';
import { BookingDetailDrawer } from '../bookings/BookingDetailDrawer';
import { BookingFormModal } from '../bookings/BookingFormModal';
import { getApartmentCalendar } from '../bookings/bookingRules';
import { needsConfirmation } from '../bookings/confirmationQueue';
import { cn } from '@/lib/utils';

const DAYS = 14;

function cellLabel(booking: Booking | null, status: string): string {
  if (status === 'blocked') return 'مغلقة';
  if (status === 'past') return 'ماضية';
  if (!booking) return 'متاحة';
  if (needsConfirmation(booking)) return 'بانتظار التأكيد';
  if (booking.status === 'awaiting-payment') return 'بانتظار الدفع';
  return 'مؤكد';
}

function cellTone(booking: Booking | null, status: string): string {
  if (status === 'blocked') return 'calendar-cell-blocked';
  if (status === 'past') return 'calendar-cell-past';
  if (!booking) return 'calendar-cell-available';
  if (needsConfirmation(booking)) return 'calendar-cell-awaiting-confirmation';
  if (booking.status === 'awaiting-payment') return 'calendar-cell-awaiting-payment';
  return 'calendar-cell-confirmed';
}

type Night = ReturnType<typeof getApartmentCalendar>[number];
type Segment = { nights: Night[]; booking: Booking | null; status: string };

/** Tape-chart segments: one stay is one spanning bar, never repeated cells. */
function segmentsFor(nights: Night[]): Segment[] {
  const segments: Segment[] = [];
  for (const night of nights) {
    const last = segments[segments.length - 1];
    if (night.booking && last?.booking?.id === night.booking.id) last.nights.push(night);
    else segments.push({ nights: [night], booking: night.booking, status: night.status });
  }
  return segments;
}

export function CalendarPage() {
  const { repositories, invalidate } = useData();
  const { params } = useHashParams();
  const today = todayRiyadh();
  const canWrite = repositories.capabilities.updateBookingStatus;
  const startParam = params.get('start') ?? '';
  const start = isValidDateString(startParam) && startParam >= today ? startParam : today;
  const selectedId = params.get('booking');
  const [formSeed, setFormSeed] = useState<{ apartmentId: string; checkIn: string } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);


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
  const dates = useMemo(
    () => Array.from({ length: DAYS }, (_, index) => addDays(start, index)),
    [start],
  );
  const selected = bookings.find((booking) => booking.id === selectedId) ?? null;

  // RTL overflow starts scrolled away from the sticky apartment column in
  // Safari, hiding apartment names. Align the apartment column with the
  // container's inline-start (right) edge on mount/start change.
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const head = container.querySelector('.calendar-apartment-head');
    if (!head) return;
    const delta = head.getBoundingClientRect().right - container.getBoundingClientRect().right;
    if (Math.abs(delta) > 1) container.scrollLeft += delta;
  }, [data, start]);

  function moveStart(days: number) {
    const next = addDays(start, days);
    const clamped = next < today ? today : next;
    navigateHash(clamped === today ? '/calendar' : `/calendar?start=${clamped}`);
  }

  function openBooking(booking: Booking) {
    const query = new URLSearchParams();
    if (start !== today) query.set('start', start);
    query.set('booking', booking.id);
    navigateHash(`/calendar?${query.toString()}`);
  }

  function closeDetail() {
    navigateHash(start === today ? '/calendar' : `/calendar?start=${start}`);
  }

  const occupancy = dates.map((date) => {
    const occupied = apartments.filter((apartment) =>
      bookings.some((b) => b.apartmentId === apartment.id && b.status === 'confirmed' && b.checkIn <= date && date < b.checkOut)).length;
    return { date, occupied, available: Math.max(0, apartments.length - occupied) };
  });
  const rangeLabel = `${formatDateAr(start, { weekday: false })} — ${formatDateAr(addDays(start, DAYS - 1), { weekday: false })}`;

  return (
    <div className="page calendar-page flex flex-col gap-5">
      <PageHeader
        eyebrow="الإشغال والإتاحة"
        title="التقويم"
        description="الشقق مقابل التواريخ. كل إقامة شريط واحد من الوصول إلى المغادرة، والملغي والمنتهي لا يظهران هنا."
        actions={
          <div className="calendar-nav flex items-center gap-2" role="group" aria-label="تنقل التقويم">
            <Button type="button" variant="outline" size="sm" onClick={() => moveStart(-DAYS)} disabled={start <= today} aria-label="الأيام السابقة">
              <span aria-hidden="true">→</span> السابق
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => navigateHash('/calendar')} disabled={start === today}>
              <Icon name="today" size={16} /> اليوم
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => moveStart(DAYS)} aria-label="الأيام التالية">
              التالي <span aria-hidden="true">←</span>
            </Button>
          </div>
        }
      />

      {loading && !data ? (
        <LoadingState />
      ) : error || !data ? (
        <ErrorState onRetry={() => invalidate()} message={errorMessage ?? undefined} />
      ) : apartments.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState icon="apartments" title="ما فيه شقق" description="أضف شقة أولًا لعرض تقويمها." />
          </CardContent>
        </Card>
      ) : (
        <Card className="calendar-card gap-0 overflow-hidden py-0">
          <div className="calendar-toolbar">
            <div className="calendar-range">
              <span className="calendar-range-icon" aria-hidden="true"><Icon name="calendar" size={18} /></span>
              <span>
                <strong>{rangeLabel}</strong>
                <small>{formatNumber(DAYS)} يوم · {formatNumber(apartments.length)} شقة</small>
              </span>
            </div>
            <ul className="calendar-legend flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground" aria-label="دليل ألوان التقويم">
              <li><Badge variant="outline"><span className="calendar-swatch calendar-cell-confirmed" aria-hidden="true" />مؤكد</Badge></li>
              <li><Badge variant="outline"><span className="calendar-swatch calendar-cell-awaiting-confirmation" aria-hidden="true" />بانتظار التأكيد</Badge></li>
              <li><Badge variant="outline"><span className="calendar-swatch calendar-cell-awaiting-payment" aria-hidden="true" />بانتظار الدفع</Badge></li>
              <li><Badge variant="outline"><span className="calendar-swatch calendar-cell-blocked" aria-hidden="true" />مغلقة</Badge></li>
              <li><Badge variant="outline"><span className="calendar-swatch calendar-cell-available" aria-hidden="true" />متاحة</Badge></li>
            </ul>
          </div>
          <p className="calendar-hint text-xs text-muted-foreground lg:hidden">اسحب أفقيًا لعرض باقي الأيام. اسم الشقة ثابت، واضغط أي ليلة متاحة لحجز جديد.</p>
          <div ref={scrollRef} className="calendar-scroll overflow-x-auto">
            <table className="occupancy-calendar" aria-label={`تقويم الشقق من ${formatDateAr(start)}`}>
              <thead>
                <tr>
                  <th scope="col" className="calendar-apartment-head">
                    <span className="calendar-head-label">الشقة</span>
                    <span className="calendar-head-sub">الإشغال أسفل كل يوم</span>
                  </th>
                  {dates.map((date) => {
                    const weekend = ['fri','sat'].includes(weekdayOfDate(date));
                    const occ = occupancy.find((o) => o.date === date);
                    return (
                      <th key={date} scope="col" aria-current={date === today ? 'date' : undefined}
                        className={cn('calendar-date-head', date === today && 'calendar-today', weekend && 'calendar-weekend')}>
                        <span className="calendar-weekday">{WEEKDAY_AR[weekdayOfDate(date)]}</span>
                        <span className="calendar-day-number">{formatNumber(Number(date.slice(8, 10)))}</span>
                        <span className="calendar-month">{formatDateAr(date, { weekday: false, year: false }).split(' ').slice(1).join(' ')}</span>
                        {date === today ? <span className="calendar-today-pill">اليوم</span> : null}
                        <span className="calendar-occupancy" title={`متاح ${formatNumber(occ?.available ?? 0)} من ${formatNumber(apartments.length)}`}>
                          <span className="calendar-occupancy-bar" aria-hidden="true">
                            <span style={{ inlineSize: apartments.length ? `${((occ?.occupied ?? 0) / apartments.length) * 100}%` : '0%' }} />
                          </span>
                          <span>{formatNumber(occ?.available ?? 0)} متاح</span>
                        </span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {apartments.map((apartment) => {
                  const nights = getApartmentCalendar(apartment, bookings, start, DAYS, today);
                  const tonight = nights.find((n) => n.date === today);
                  return (
                    <tr key={apartment.id} className="calendar-row">
                      <th scope="row" className="calendar-apartment-cell">
                        <span className="calendar-apartment-name">{apartment.name}</span>
                        <span className="calendar-apartment-meta">
                          <span className={cn('calendar-tonight-dot', tonight?.booking ? 'is-occupied' : tonight?.status === 'blocked' ? 'is-blocked' : 'is-available')} aria-hidden="true" />
                          {apartment.district} · {formatSar(apartment.pricePerNightSar)}/ليلة
                        </span>
                      </th>
                      {segmentsFor(nights).map((segment) => {
                        const first = segment.nights[0];
                        const booking = segment.booking;
                        const label = cellLabel(booking, segment.status);
                        const weekend = ['fri','sat'].includes(weekdayOfDate(first.date));
                        if (booking) {
                          const arrives = booking.checkIn >= start;
                          const departs = booking.checkOut <= addDays(start, DAYS);
                          return (
                            <td key={first.date} colSpan={segment.nights.length}
                              className={cn('calendar-cell calendar-segment', cellTone(booking, segment.status), first.date === today && 'calendar-cell-today')}>
                              <button type="button" className="calendar-bar" onClick={() => openBooking(booking)}
                                aria-label={`${apartment.name}، ${booking.guestName}، ${label}، من ${formatDateAr(booking.checkIn)} إلى ${formatDateAr(booking.checkOut)}`}>
                                <span className="calendar-bar-guest">{booking.guestName}</span>
                                <span className="calendar-bar-meta">
                                  {arrives ? 'وصول' : 'مقيم'} · {formatNights(segment.nights.length)}{departs ? ' · مغادرة' : ''}
                                </span>
                                <span className="calendar-bar-status">{label}</span>
                              </button>
                            </td>
                          );
                        }
                        return (
                          <td key={first.date}
                            className={cn('calendar-cell', cellTone(null, segment.status), weekend && 'calendar-weekend-cell', first.date === today && 'calendar-cell-today')}>
                            {canWrite && segment.status === 'available' ? (
                              <button type="button" className="calendar-available-button"
                                onClick={() => setFormSeed({ apartmentId: apartment.id, checkIn: first.date })}
                                aria-label={`حجز جديد في ${apartment.name} بتاريخ ${formatDateAr(first.date)}`}>
                                <Icon name="plus" size={14} />
                                <span>متاحة</span>
                              </button>
                            ) : (
                              <span className="calendar-cell-static"><span>{label}</span></span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="calendar-foot">
            <span><Icon name="check" size={14} /> الشريط الواحد = إقامة واحدة من الوصول إلى المغادرة</span>
            <span>يوم المغادرة متاح لضيف جديد</span>
          </div>
        </Card>
      )}

      <BookingDetailDrawer booking={selected} onClose={closeDetail} />

      {formSeed ? (
        <BookingFormModal
          apartments={apartments}
          coordinators={coordinators}
          bookings={bookings}
          initialApartmentId={formSeed.apartmentId}
          initialCheckIn={formSeed.checkIn}
          onClose={() => setFormSeed(null)}
        />
      ) : null}
    </div>
  );
}

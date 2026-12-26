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
import { WEEKDAY_AR, formatDateAr, formatNumber } from '../../shared/format';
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

  return (
    <div className="page flex flex-col gap-5">
      <PageHeader
        eyebrow="الإشغال والإتاحة"
        title="التقويم"
        description="الشقق مقابل التواريخ. الملغي والمنتهي لا يظهران هنا."
        actions={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => moveStart(-DAYS)}
              disabled={start <= today}
            >
              السابق
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => moveStart(DAYS)}>
              التالي
            </Button>
          </div>
        }
      />

      <ul className="calendar-legend flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground" aria-label="دليل ألوان التقويم">
        <li><Badge variant="outline"><span className="calendar-swatch calendar-cell-confirmed" aria-hidden="true" />مؤكد</Badge></li>
        <li><Badge variant="outline"><span className="calendar-swatch calendar-cell-awaiting-confirmation" aria-hidden="true" />بانتظار التأكيد</Badge></li>
        <li><Badge variant="outline"><span className="calendar-swatch calendar-cell-awaiting-payment" aria-hidden="true" />بانتظار الدفع</Badge></li>
        <li><Badge variant="outline"><span className="calendar-swatch calendar-cell-blocked" aria-hidden="true" />مغلقة</Badge></li>
        <li><Badge variant="outline"><span className="calendar-swatch calendar-cell-available" aria-hidden="true" />متاحة</Badge></li>
        <li><Badge variant="outline">وصول / مغادرة</Badge></li>
      </ul>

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
        <>
        <p className="text-xs text-muted-foreground lg:hidden">اسحب أفقيًا لعرض باقي الأيام. اسم الشقة ثابت.</p>
        <Card className="calendar-card gap-0 overflow-hidden py-0">
          <div ref={scrollRef} className="calendar-scroll overflow-x-auto">
            <table className="occupancy-calendar" aria-label={`تقويم الشقق من ${formatDateAr(start)}`}>
              <thead>
                <tr>
                  <th scope="col" className="calendar-apartment-head">الشقة</th>
                  {dates.map((date) => (
                    <th key={date} scope="col" aria-current={date === today ? 'date' : undefined} className={cn(date === today && 'calendar-today')}>
                      <span className="block text-xs font-medium text-muted-foreground">
                        {WEEKDAY_AR[weekdayOfDate(date)]}
                      </span>
                      <span className="block text-xs font-semibold">
                        {formatNumber(Number(date.slice(8, 10)))}
                      </span>
                      <span className="calendar-month block text-xs text-muted-foreground">
                        {formatDateAr(date, { weekday: false, year: false }).split(' ').slice(1).join(' ')}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {apartments.map((apartment) => {
                  const nights = getApartmentCalendar(apartment, bookings, start, DAYS, today);
                  return (
                    <tr key={apartment.id}>
                      <th scope="row" className="calendar-apartment-cell">
                        <span className="block break-words text-xs font-semibold">{apartment.name}</span>
                        <span className="block text-xs font-normal text-muted-foreground">
                          {apartment.district}
                        </span>
                      </th>
                      {nights.map((night) => {
                        const booking = night.booking;
                        const label = cellLabel(booking, night.status);
                        const content = booking ? (
                          <>
                            <span className="block truncate text-xs font-semibold">{booking.guestName}</span>
                            <span className="block truncate text-xs">{label}</span>
                          </>
                        ) : (
                          <span className="block text-xs">{label}</span>
                        );
                        return (
                          <td key={night.date} className={cn('calendar-cell', cellTone(booking, night.status))}>
                            {booking ? (
                              <button
                                type="button"
                                className="calendar-cell-button"
                                onClick={() => openBooking(booking)}
                                aria-label={`${apartment.name} ${formatDateAr(night.date)} ${label} ${booking.guestName}`}
                              >
                                {content}
                              </button>
                            ) : canWrite && night.status === 'available' ? (
                              <button
                                type="button"
                                className="calendar-cell-button"
                                onClick={() => setFormSeed({ apartmentId: apartment.id, checkIn: night.date })}
                                aria-label={`حجز جديد في ${apartment.name} بتاريخ ${formatDateAr(night.date)}`}
                              >
                                <Icon name="plus" size={12} />
                                {content}
                              </button>
                            ) : (
                              <span className="calendar-cell-static">{content}</span>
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
        </Card>
        </>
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

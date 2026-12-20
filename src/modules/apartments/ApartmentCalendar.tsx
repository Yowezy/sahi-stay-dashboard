import { useMemo } from 'react';
import type { Booking } from '../../data/types';
import { formatDateAr } from '../../shared/format';
import { getApartmentCalendar, type NightStatus } from '../bookings/bookingRules';
import { cn } from '@/lib/utils';

const STATUS_LABEL: Record<NightStatus, string> = {
  available: 'متاح',
  booked: 'محجوز',
  blocked: 'مغلق',
  past: 'سابق',
  checkout: 'مغادرة',
};

const STATUS_CLASS: Record<NightStatus, string> = {
  available: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  booked: 'border-red-200 bg-red-50 text-red-900',
  blocked: 'border-amber-200 bg-amber-50 text-amber-950',
  past: 'border-border bg-muted/40 text-muted-foreground opacity-70',
  checkout: 'border-border bg-muted/40 text-muted-foreground',
};

interface ApartmentCalendarProps {
  apartmentId: string;
  bookings: Booking[];
  blockedDates: string[];
  today: string;
  days?: number;
  editable?: boolean;
  onToggleBlocked?: (date: string) => void;
}

export function ApartmentCalendar({
  apartmentId,
  bookings,
  blockedDates,
  today,
  days = 14,
  editable = false,
  onToggleBlocked,
}: ApartmentCalendarProps) {
  const nights = useMemo(
    () =>
      getApartmentCalendar(
        { id: apartmentId, blockedDates },
        bookings,
        today,
        days,
        today,
      ),
    [apartmentId, blockedDates, bookings, today, days],
  );

  return (
    <div className="apartment-calendar flex min-w-0 flex-col gap-2">
      <ul className="calendar-legend flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
        <li className="inline-flex items-center gap-1.5">
          <span className="size-2.5 border border-emerald-300 bg-emerald-100" aria-hidden="true" />
          متاح
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="size-2.5 border border-red-300 bg-red-100" aria-hidden="true" />
          محجوز
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="size-2.5 border border-amber-300 bg-amber-100" aria-hidden="true" />
          مغلق يدوياً
        </li>
      </ul>
      <ol className="calendar-grid grid grid-cols-7 gap-1.5" aria-label="تقويم الإتاحة">
        {nights.map((night) => {
          const interactive =
            editable &&
            night.status !== 'booked' &&
            night.status !== 'past' &&
            night.status !== 'checkout' &&
            Boolean(onToggleBlocked);
          const statusLabel = STATUS_LABEL[night.status];
          const content = (
            <>
              <span className="block text-xs font-semibold leading-tight">
                {night.date.slice(8, 10)}
              </span>
              <span className="mt-0.5 block text-[10px] leading-tight">{statusLabel}</span>
            </>
          );
          return (
            <li key={night.date} className="min-w-0">
              {interactive ? (
                <button
                  type="button"
                  className={cn(
                    'calendar-day flex min-h-11 w-full flex-col items-center justify-center border px-1 py-1.5 text-center transition-colors hover:ring-2 hover:ring-ring/30',
                    STATUS_CLASS[night.status],
                  )}
                  onClick={() => onToggleBlocked?.(night.date)}
                  aria-pressed={night.status === 'blocked'}
                  aria-label={`${formatDateAr(night.date, { weekday: false })} — ${statusLabel}${night.status === 'blocked' ? ' (اضغط للفتح)' : ' (اضغط للإغلاق)'}`}
                >
                  {content}
                </button>
              ) : (
                <div
                  className={cn(
                    'calendar-day flex min-h-11 w-full flex-col items-center justify-center border px-1 py-1.5 text-center',
                    STATUS_CLASS[night.status],
                  )}
                  title={`${formatDateAr(night.date, { weekday: false })} — ${statusLabel}${
                    night.booking ? ` (${night.booking.reference})` : ''
                  }`}
                >
                  {content}
                </div>
              )}
              {night.booking && !interactive ? (
                <span className="sr-only">
                  {formatDateAr(night.date, { weekday: false })} — محجوز {night.booking.reference}
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

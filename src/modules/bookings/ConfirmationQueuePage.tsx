import { useEffect, useMemo, useRef, useState } from 'react';
import { useData } from '../../app/DataProvider';
import { navigateHash, useHashParams } from '../../app/useHashRoute';
import { useRepoQuery } from '../../app/useRepoQuery';
import { EmptyState, ErrorState, LoadingState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import { Button } from '../../components/ui/button';
import { Card, CardContent } from '../../components/ui/card';
import type { Booking } from '../../data/types';
import {
  formatDateRangeAr,
  formatDateTimeAr,
  formatNights,
  formatNumber,
  formatSar,
} from '../../shared/format';
import { BookingDetailDrawer } from './BookingDetailDrawer';
import { confirmationQueue } from './confirmationQueue';

export function ConfirmationQueuePage() {
  const { repositories, invalidate } = useData();
  const { params } = useHashParams();
  const selectedId = params.get('booking');
  const [skippedIds, setSkippedIds] = useState<Set<string>>(new Set());
  const [lastCheckedAt, setLastCheckedAt] = useState(() => new Date().toISOString());
  const decidedRef = useRef<Set<string>>(new Set());

  const { data, loading, error, errorMessage } = useRepoQuery(
    () => repositories.bookings.list(),
    [],
  );

  useEffect(() => { if (data) setLastCheckedAt(new Date().toISOString()); }, [data]);
  const bookings = data ?? [];
  const queue = useMemo(() => confirmationQueue(bookings), [bookings]);
  const visibleQueue = queue.filter((booking) => !skippedIds.has(booking.id));
  const selected =
    queue.find((booking) => booking.id === selectedId) ??
    bookings.find((booking) => booking.id === selectedId) ??
    null;
  const selectedIndex = selected ? queue.findIndex((booking) => booking.id === selected.id) : -1;

  // Deep link to an already-decided booking: show its outcome in the drawer.
  const decidedBooking =
    selected && !queue.some((booking) => booking.id === selected.id) ? selected : null;

  useEffect(() => {
    if (!data || !selectedId) return;
    if (!bookings.some((booking) => booking.id === selectedId)) {
      navigateHash('/confirmation', { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, selectedId]);

  function openBooking(booking: Booking) {
    navigateHash(`/confirmation?booking=${encodeURIComponent(booking.id)}`);
  }

  function closeDetail() {
    navigateHash('/confirmation');
  }

  function advanceAfterDecision(decided: Booking) {
    decidedRef.current.add(decided.id);
    const remaining = queue.filter(
      (booking) => booking.id !== decided.id && !decidedRef.current.has(booking.id),
    );
    const next = remaining.find((booking) => !skippedIds.has(booking.id)) ?? remaining[0];
    if (next) {
      navigateHash(`/confirmation?booking=${encodeURIComponent(next.id)}`, { replace: true });
    } else {
      navigateHash('/confirmation', { replace: true });
    }
  }

  function skipCurrent() {
    if (!selected) return;
    const nextSkipped = new Set(skippedIds);
    nextSkipped.add(selected.id);
    setSkippedIds(nextSkipped);
    const next = queue.find(
      (booking) => booking.id !== selected.id && !nextSkipped.has(booking.id),
    );
    if (next) {
      navigateHash(`/confirmation?booking=${encodeURIComponent(next.id)}`, { replace: true });
    } else {
      navigateHash('/confirmation', { replace: true });
    }
  }

  return (
    <div className="page flex flex-col gap-5">
      <PageHeader
        eyebrow="مراجعة إثباتات الدفع"
        title="بانتظار التأكيد"
        description="إثباتات وصلت وتنتظر قرارك. الأقدم وصولًا أولًا، وكل إثبات يُراجع وحده."
      />

      {loading && !data ? (
        <LoadingState />
      ) : error || !data ? (
        <ErrorState onRetry={() => invalidate()} message={errorMessage ?? undefined} />
      ) : queue.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              icon="confirm"
              title="لا شيء بانتظار التأكيد"
              description={`كل الإثباتات الواصلة تم التعامل معها. آخر فحص ${formatDateTimeAr(lastCheckedAt)}.`}
            />
          </CardContent>
        </Card>
      ) : (
        <>
          <p className="text-xs text-muted-foreground" role="status">
            {formatNumber(queue.length)} إثبات بانتظار قرارك
            {skippedIds.size > 0
              ? ` · تم تخطي ${formatNumber(skippedIds.size)} في هذه الجلسة`
              : ''}
          </p>
          {skippedIds.size > 0 ? <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => setSkippedIds(new Set())}>إظهار المتخطاة</Button> : null}
          <ul className="mx-auto flex w-full max-w-5xl flex-col gap-3" role="list" aria-label="إثباتات بانتظار التأكيد">
            {visibleQueue.map((booking, index) => {
              const claimedAt = booking.paymentProofReceivedAt ?? booking.paymentClaimedAt;
              return (
                <li key={booking.id}>
                  <button
                    type="button"
                    className="confirmation-queue-row flex w-full flex-col gap-2 border border-border bg-card p-4 text-start transition-colors hover:bg-muted/40"
                    onClick={() => openBooking(booking)}
                    aria-label={`مراجعة إثبات حجز ${booking.guestName} ${booking.reference}`}
                  >
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <strong className="text-sm font-semibold">{booking.guestName}</strong>
                      <span className="text-xs font-semibold text-muted-foreground">الترتيب {formatNumber(index + 1)} من {formatNumber(visibleQueue.length)}</span>
                    </span>
                    <span className="text-xs leading-5 text-muted-foreground">
                      {booking.apartmentName} · {formatDateRangeAr(booking.checkIn, booking.checkOut)}{' '}
                      · {formatNights(booking.nights)}
                    </span>
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <strong className="font-heading text-sm text-foreground">
                        {formatSar(booking.totalSar)}
                      </strong>
                      {claimedAt ? <span>وصل الإثبات: {formatDateTimeAr(claimedAt)}</span> : null}
                      <span dir="ltr">{booking.reference}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold">
                      <Icon name="proof" size={16} />
                      مراجعة الإثبات
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {visibleQueue.length === 0 ? (
            <Card>
              <CardContent>
                <EmptyState
                  compact
                  icon="confirm"
                  title="تم تخطي كل الإثباتات في هذه الجلسة"
                  description="الإثباتات ما زالت بانتظار قرارك."
                  action={
                    <Button type="button" variant="outline" size="sm" onClick={() => setSkippedIds(new Set())}>
                      إظهارها من جديد
                    </Button>
                  }
                />
              </CardContent>
            </Card>
          ) : null}
        </>
      )}

      <BookingDetailDrawer
        booking={selected}
        onClose={closeDetail}
        queueLabel={
          selectedIndex >= 0
            ? `${formatNumber(selectedIndex + 1)} من ${formatNumber(queue.length)}`
            : decidedBooking
              ? 'تم التعامل معه'
              : undefined
        }
        onSkip={selectedIndex >= 0 ? skipCurrent : undefined}
        onDecided={(decided) => advanceAfterDecision(decided)}
      />
    </div>
  );
}

import { lazy, Suspense, useMemo, useState } from 'react';
import { useData } from '../../app/DataProvider';
import { useRepoQuery } from '../../app/useRepoQuery';
import { useToast } from '../../app/ToastProvider';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { EmptyState, ErrorState, LoadingState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import { ReadOnlyNotice } from '../../components/ReadOnlyNotice';
import { StatusBadge } from '../../components/StatusBadge';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { NativeSelect, NativeSelectOption } from '../../components/ui/native-select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui/table';
import { toArabicErrorMessage } from '../../data/api/errors';
import type { Booking, BookingStatus } from '../../data/types';
import {
  BOOKING_SOURCE_LABELS,
  BOOKING_STATUS_LABELS,
  BOOKING_STATUS_ORDER,
  CONFIRMATION_DELIVERY_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../../shared/labels';
import { formatDateRangeAr, formatDateTimeAr, formatNights, formatSar } from '../../shared/format';
import { cn } from '@/lib/utils';

const BookingFormModal = lazy(() =>
  import('./BookingFormModal').then((module) => ({ default: module.BookingFormModal })),
);

type StatusFilter = 'all' | BookingStatus;
type ApartmentFilter = 'all' | string;

function PaymentProofCell({ booking, canView }: { booking: Booking; canView: boolean }) {
  if (!canView) {
    return <span className="text-[11px] text-muted-foreground">غير متاح</span>;
  }
  if (!booking.paymentProofUrl) {
    return <span className="text-[11px] text-muted-foreground">بدون إثبات</span>;
  }
  return (
    <a
      href={booking.paymentProofUrl}
      target="_blank"
      rel="noreferrer noopener"
      className="inline-flex items-center gap-2 border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground underline-offset-4 hover:underline"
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

export function BookingsPage() {
  const { repositories, invalidate } = useData();
  const { toast } = useToast();
  const canWrite = repositories.capabilities.updateBookingStatus;
  const canCreate = repositories.capabilities.updateBookingStatus;

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [apartmentFilter, setApartmentFilter] = useState<ApartmentFilter>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [deliveryById, setDeliveryById] = useState<
    Record<string, Booking['confirmationDelivery']>
  >({});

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

  const counts = useMemo(() => {
    const byStatus: Record<BookingStatus, number> = {
      'awaiting-payment': 0,
      confirmed: 0,
      cancelled: 0,
      expired: 0,
    };
    for (const booking of bookings) byStatus[booking.status] += 1;
    return { total: bookings.length, ...byStatus };
  }, [bookings]);

  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return [...bookings]
      .filter((booking) => {
        if (statusFilter !== 'all' && booking.status !== statusFilter) return false;
        if (apartmentFilter !== 'all' && booking.apartmentId !== apartmentFilter) return false;
        if (!query) return true;
        const haystack = [
          booking.guestName,
          booking.guestPhone,
          booking.reference,
          booking.apartmentName,
          booking.coordinatorName,
          booking.notes,
        ]
          .join(' ')
          .toLocaleLowerCase();
        return haystack.includes(query);
      })
      .sort((a, b) => {
        if (a.checkIn !== b.checkIn) return b.checkIn.localeCompare(a.checkIn);
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [bookings, search, statusFilter, apartmentFilter]);

  const hasFilters = search.trim() !== '' || statusFilter !== 'all' || apartmentFilter !== 'all';

  function clearFilters() {
    setSearch('');
    setStatusFilter('all');
    setApartmentFilter('all');
  }

  async function handleConfirm(booking: Booking) {
    if (!canWrite || confirmingId) return;
    setConfirmingId(booking.id);
    try {
      const confirmed = await repositories.bookings.confirm(booking.id);
      if (confirmed.confirmationDelivery) {
        setDeliveryById((previous) => ({
          ...previous,
          [booking.id]: confirmed.confirmationDelivery,
        }));
      }
      toast(`تم تأكيد دفع الحجز ${booking.reference} — الحجز مؤكد الآن.`);
      invalidate();
    } catch (caught) {
      toast(toArabicErrorMessage(caught), 'error');
    } finally {
      setConfirmingId(null);
    }
  }

  async function handleResend(booking: Booking) {
    if (!canWrite || resendingId) return;
    setResendingId(booking.id);
    try {
      const resent = await repositories.bookings.resendConfirmation(booking.id);
      const delivery = resent.confirmationDelivery ?? 'pending';
      setDeliveryById((previous) => ({ ...previous, [booking.id]: delivery }));
      toast(
        delivery === 'sent'
          ? `تم إعادة إرسال تأكيد الحجز ${booking.reference}.`
          : `إعادة إرسال تأكيد الحجز ${booking.reference} قيد الإرسال.`,
      );
      invalidate();
    } catch (caught) {
      toast(toArabicErrorMessage(caught), 'error');
    } finally {
      setResendingId(null);
    }
  }

  function askCancel(booking: Booking) {
    if (!canWrite || booking.status === 'cancelled' || booking.status === 'expired') return;
    setCancelError('');
    setCancelTarget(booking);
  }

  async function handleCancel() {
    if (!cancelTarget || !canWrite || cancelling) return;
    const target = cancelTarget;
    setCancelling(true);
    setCancelError('');
    try {
      await repositories.bookings.cancel(target.id);
      setCancelTarget(null);
      toast(`تم إلغاء الحجز ${target.reference}.`);
      invalidate();
    } catch (caught) {
      setCancelError(toArabicErrorMessage(caught));
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="page flex flex-col gap-5">
      <PageHeader
        eyebrow="إدارة الحجوزات"
        title="الحجوزات"
        description="تابع كل طلبات الحجز، راجع إثباتات التحويل، وأكّد الدفع أو ألغِ الحجز بضغطة واحدة."
        actions={
          canCreate ? (
            <Button type="button" onClick={() => setFormOpen(true)} disabled={apartments.length === 0}>
              <Icon name="plus" size={16} />
              حجز جديد
            </Button>
          ) : null
        }
      />

      {!canWrite ? <ReadOnlyNotice /> : null}

      {loading && !data ? (
        <LoadingState />
      ) : error || !data ? (
        <ErrorState onRetry={() => invalidate()} message={errorMessage ?? undefined} />
      ) : (
        <>
          <section className="stat-grid grid grid-cols-2 gap-3 lg:grid-cols-5" aria-label="ملخص الحجوزات">
            <Card className="stat-card py-4">
              <CardContent>
                <span className="card-subtitle block text-[11px] text-muted-foreground">كل الحجوزات</span>
                <strong className="stat-number mt-1 block font-heading text-3xl font-bold leading-none">
                  {counts.total}
                </strong>
              </CardContent>
            </Card>
            <Card className="stat-card py-4">
              <CardContent>
                <span className="card-subtitle block text-[11px] text-muted-foreground">
                  {BOOKING_STATUS_LABELS['awaiting-payment']}
                </span>
                <strong className="stat-number mt-1 block font-heading text-3xl font-bold leading-none">
                  {counts['awaiting-payment']}
                </strong>
              </CardContent>
            </Card>
            <Card className="stat-card py-4">
              <CardContent>
                <span className="card-subtitle block text-[11px] text-muted-foreground">
                  {BOOKING_STATUS_LABELS.confirmed}
                </span>
                <strong className="stat-number mt-1 block font-heading text-3xl font-bold leading-none">
                  {counts.confirmed}
                </strong>
              </CardContent>
            </Card>
            <Card className="stat-card py-4">
              <CardContent>
                <span className="card-subtitle block text-[11px] text-muted-foreground">
                  {BOOKING_STATUS_LABELS.cancelled}
                </span>
                <strong className="stat-number mt-1 block font-heading text-3xl font-bold leading-none">
                  {counts.cancelled}
                </strong>
              </CardContent>
            </Card>
            <Card className="stat-card py-4">
              <CardContent>
                <span className="card-subtitle block text-[11px] text-muted-foreground">
                  {BOOKING_STATUS_LABELS.expired}
                </span>
                <strong className="stat-number mt-1 block font-heading text-3xl font-bold leading-none">
                  {counts.expired}
                </strong>
              </CardContent>
            </Card>
          </section>

          <Card className="filter-card gap-3 py-4">
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="field flex min-w-0 flex-col gap-1.5">
                <label htmlFor="bookings-search" className="field-label text-xs font-medium">
                  البحث
                </label>
                <Input
                  id="bookings-search"
                  type="search"
                  value={search}
                  placeholder="اسم الضيف، الجوال، رقم الحجز، الشقة..."
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
              <div className="field flex min-w-0 flex-col gap-1.5">
                <label htmlFor="bookings-status-filter" className="field-label text-xs font-medium">
                  الحالة
                </label>
                <NativeSelect
                  id="bookings-status-filter"
                  className="w-full"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
                >
                  <NativeSelectOption value="all">كل الحالات</NativeSelectOption>
                  {BOOKING_STATUS_ORDER.map((status) => (
                    <NativeSelectOption key={status} value={status}>
                      {BOOKING_STATUS_LABELS[status]}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
              <div className="field flex min-w-0 flex-col gap-1.5">
                <label htmlFor="bookings-apartment-filter" className="field-label text-xs font-medium">
                  الشقة
                </label>
                <div className="flex items-center gap-2">
                  <NativeSelect
                    id="bookings-apartment-filter"
                    className="min-w-0 flex-1"
                    value={apartmentFilter}
                    onChange={(event) => setApartmentFilter(event.target.value)}
                  >
                    <NativeSelectOption value="all">كل الشقق</NativeSelectOption>
                    {apartments.map((apartment) => (
                      <NativeSelectOption key={apartment.id} value={apartment.id}>
                        {apartment.name}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                  {hasFilters ? (
                    <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
                      مسح الفلاتر
                    </Button>
                  ) : null}
                </div>
              </div>
            </CardContent>
          </Card>

          {bookings.length === 0 ? (
            <Card>
              <CardContent>
                <EmptyState
                  icon="bookings"
                  title="ما فيه حجوزات"
                  description="ابدأ بإضافة أول حجز يدوي."
                />
              </CardContent>
            </Card>
          ) : filtered.length === 0 ? (
            <Card>
              <CardContent>
                <EmptyState
                  icon="search"
                  title="ما فيه نتائج"
                  description="ما فيه حجوزات تطابق البحث أو الفلاتر الحالية."
                  action={
                    <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
                      مسح الفلاتر
                    </Button>
                  }
                />
              </CardContent>
            </Card>
          ) : (
            <Card className="table-card gap-0 overflow-hidden py-0">
              <div className="overflow-x-auto">
                <Table className="bookings-table" aria-label="جدول الحجوزات">
                  <TableHeader>
                    <TableRow>
                      <TableHead>الضيف</TableHead>
                      <TableHead>الشقة</TableHead>
                      <TableHead>الإقامة</TableHead>
                      <TableHead>الإجمالي</TableHead>
                      <TableHead>الحالة</TableHead>
                      <TableHead>إثبات الدفع</TableHead>
                      <TableHead>الإجراءات</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((booking) => (
                      <TableRow
                        key={booking.id}
                        className={cn(booking.status === 'cancelled' && 'row-cancelled')}
                      >
                        <TableCell data-label="الضيف">
                          <div className="cell-stack flex min-w-0 flex-col gap-0.5">
                            <strong className="break-words text-xs font-semibold">
                              {booking.guestName}
                            </strong>
                            <span className="text-[11px] text-muted-foreground" dir="ltr">
                              {booking.guestPhone}
                            </span>
                            <span className="text-[11px] text-muted-foreground" dir="ltr">
                              {booking.reference}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell data-label="الشقة">
                          <div className="cell-stack flex min-w-0 flex-col gap-0.5">
                            <strong className="break-words text-xs font-semibold">
                              {booking.apartmentName}
                            </strong>
                            <span className="text-[11px] text-muted-foreground">
                              {booking.coordinatorName || 'بدون منسق'}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell data-label="الإقامة">
                          <div className="cell-stack flex min-w-0 flex-col gap-0.5">
                            <strong className="text-xs font-semibold">
                              {formatDateRangeAr(booking.checkIn, booking.checkOut)}
                            </strong>
                            <span className="text-[11px] text-muted-foreground">
                              {formatNights(booking.nights)} · {BOOKING_SOURCE_LABELS[booking.source]}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell data-label="الإجمالي">
                          <strong className="font-heading text-sm font-semibold">
                            {formatSar(booking.totalSar)}
                          </strong>
                        </TableCell>
                        <TableCell data-label="الحالة">
                          <div className="cell-stack flex min-w-0 flex-col items-start gap-1">
                            <StatusBadge status={booking.status} />
                            <span className="text-[11px] text-muted-foreground">
                              الدفع: {PAYMENT_STATUS_LABELS[booking.paymentStatus]}
                            </span>
                            {booking.status === 'awaiting-payment' && booking.holdExpiresAt ? (
                              <span className="text-[11px] text-muted-foreground">
                                ينتهي التثبيت: {formatDateTimeAr(booking.holdExpiresAt)}
                              </span>
                            ) : null}
                            {(deliveryById[booking.id] ?? booking.confirmationDelivery) ? (
                              <span className="text-[11px] text-muted-foreground">
                                {
                                  CONFIRMATION_DELIVERY_LABELS[
                                    (deliveryById[booking.id] ??
                                      booking.confirmationDelivery)!
                                  ]
                                }
                              </span>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell data-label="إثبات الدفع">
                          <PaymentProofCell booking={booking} canView={canWrite} />
                        </TableCell>
                        <TableCell data-label="الإجراءات">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {booking.status === 'awaiting-payment' && canWrite ? (
                              <Button
                                type="button"
                                size="sm"
                                className="booking-confirm-button"
                                onClick={() => handleConfirm(booking)}
                                disabled={confirmingId === booking.id}
                                aria-label={`تأكيد الحجز ${booking.reference}`}
                              >
                                <Icon name="confirm" size={14} />
                                {confirmingId === booking.id ? 'جاري التأكيد…' : 'تأكيد'}
                              </Button>
                            ) : null}
                            {booking.status === 'confirmed' && canWrite ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleResend(booking)}
                                disabled={resendingId === booking.id}
                                aria-label={`إعادة إرسال تأكيد الحجز ${booking.reference}`}
                              >
                                <Icon name="refresh" size={14} />
                                {resendingId === booking.id
                                  ? 'جاري الإرسال…'
                                  : 'إعادة إرسال التأكيد'}
                              </Button>
                            ) : null}
                            {booking.status !== 'cancelled' &&
                            booking.status !== 'expired' &&
                            canWrite ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => askCancel(booking)}
                                aria-label={`إلغاء الحجز ${booking.reference}`}
                              >
                                <Icon name="cancel" size={14} />
                                إلغاء
                              </Button>
                            ) : null}
                            {booking.status === 'cancelled' ? (
                              <Badge variant="outline" className="text-[10px] text-muted-foreground">
                                ملغي
                              </Badge>
                            ) : null}
                            {!canWrite ? (
                              <span className="text-[11px] text-muted-foreground">عرض فقط</span>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Card>
          )}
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

      <ConfirmDialog
        open={cancelTarget !== null}
        title="إلغاء الحجز؟"
        message={
          cancelTarget ? (
            <>
              <p>
                راح يتم إلغاء حجز <strong>{cancelTarget.guestName}</strong> في{' '}
                <strong>{cancelTarget.apartmentName}</strong> ({cancelTarget.reference}).
              </p>
              <p className="confirm-note">تُحرَّر ليالي الشقة بعد الإلغاء ويمكن الحجز فيها من جديد.</p>
            </>
          ) : null
        }
        confirmLabel="إلغاء الحجز"
        cancelLabel="تراجع"
        tone="danger"
        busy={cancelling}
        error={cancelError}
        onConfirm={handleCancel}
        onClose={() => {
          if (!cancelling) {
            setCancelTarget(null);
            setCancelError('');
          }
        }}
      />
    </div>
  );
}

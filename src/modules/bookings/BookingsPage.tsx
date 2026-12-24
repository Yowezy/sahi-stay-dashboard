import { useEffect, useMemo, useRef, useState } from 'react';
import { useData } from '../../app/DataProvider';
import { navigateHash, useHashParams } from '../../app/useHashRoute';
import { useRepoQuery } from '../../app/useRepoQuery';
import { EmptyState, ErrorState, LoadingState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import { ReadOnlyNotice } from '../../components/ReadOnlyNotice';
import { StatusBadge } from '../../components/StatusBadge';
import { Button } from '../../components/ui/button';
import { Card, CardContent } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { NativeSelect, NativeSelectOption } from '../../components/ui/native-select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table';
import { Alert, AlertDescription, AlertTitle } from '../../components/ui/alert';
import { todayRiyadh } from '../../data/time';
import type { Booking } from '../../data/types';
import { bookingIdFromPath } from '../../app/routes';
import { bookingStatusPresentation } from '../../shared/bookingStatusPresentation';
import { formatDateRangeAr, formatDateTimeAr, formatNights, formatNumber, formatSar } from '../../shared/format';
import { BOOKING_SOURCE_LABELS } from '../../shared/labels';
import { cn } from '@/lib/utils';
import { BookingDetailDrawer } from './BookingDetailDrawer';
import { BookingFormModal } from './BookingFormModal';
import { BOOKING_CHIPS, DEFAULT_BOOKING_FILTERS, filterBookings, parseBookingFilters, serializeBookingFilters, type BookingFilters, type BookingSort } from './bookingFilters';
import { confirmationCount, needsConfirmation } from './confirmationQueue';

const PAGE_SIZE = 20;

export function BookingsPage() {
  const { repositories, invalidate } = useData();
  const { path, params } = useHashParams();
  const canWrite = repositories.capabilities.updateBookingStatus;
  const today = todayRiyadh();
  const filters = parseBookingFilters(params);
  const selectedId = params.get('booking');
  const deepLinkId = bookingIdFromPath(path);
  const [formOpen, setFormOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [notice, setNotice] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const deepLinkHandled = useRef<string | null>(null);
  const { data, loading, error, errorMessage } = useRepoQuery(
    () => Promise.all([repositories.bookings.list(), repositories.apartments.list(), repositories.coordinators.list()])
      .then(([bookings, apartments, coordinators]) => ({ bookings, apartments, coordinators })),
    [],
  );
  const bookings = data?.bookings ?? [];
  const apartments = data?.apartments ?? [];
  const coordinators = data?.coordinators ?? [];
  const filtered = useMemo(() => filterBookings(bookings, filters, today), [bookings, filters, today]);
  const visible = filtered.slice(0, visibleCount);
  const selected = bookings.find((b) => b.id === selectedId) ?? null;
  const pendingCount = confirmationCount(bookings);

  useEffect(() => { setVisibleCount(PAGE_SIZE); }, [params.toString()]);

  useEffect(() => {
    if (!data || !deepLinkId || deepLinkHandled.current === deepLinkId) return;
    deepLinkHandled.current = deepLinkId;
    const target = bookings.find((b) => b.id === deepLinkId);
    if (!target) {
      setNotice('ما لقينا الحجز المطلوب في هذا الحساب. هذه قائمة الحجوزات.');
      navigateHash('/bookings?chip=all', { replace: true });
      return;
    }
    if (canWrite && needsConfirmation(target)) {
      navigateHash(`/confirmation?booking=${encodeURIComponent(target.id)}`, { replace: true });
      return;
    }
    navigateHash(`/bookings?chip=all&booking=${encodeURIComponent(target.id)}`, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, deepLinkId]);

  function updateFilters(next: BookingFilters, replace = false) {
    const query = serializeBookingFilters(next);
    if (selectedId) query.set('booking', selectedId);
    const text = query.toString();
    navigateHash(text ? `/bookings?${text}` : '/bookings', { replace });
  }
  function openBooking(booking: Booking) {
    const query = serializeBookingFilters(filters);
    query.set('booking', booking.id);
    navigateHash(`/bookings?${query.toString()}`);
  }
  function closeDetail() {
    const query = serializeBookingFilters(filters);
    const text = query.toString();
    navigateHash(text ? `/bookings?${text}` : '/bookings');
  }
  const hasFilters = JSON.stringify(filters) !== JSON.stringify(DEFAULT_BOOKING_FILTERS);

  return (
    <div className="page flex flex-col gap-5">
      <PageHeader eyebrow="إدارة الحجوزات" title="الحجوزات"
        description="سجل الحجوزات الكامل مع البحث والفلترة. افتح أي حجز لمراجعة تفاصيله وإثباته."
        actions={canWrite ? <Button type="button" onClick={() => setFormOpen(true)} disabled={apartments.length === 0}><Icon name="plus" size={16} />حجز جديد</Button> : null} />
      {!canWrite ? <ReadOnlyNotice /> : null}
      {notice ? <Alert role="status" className="bg-muted/40 px-4 py-3"><AlertTitle className="sr-only">تنبيه</AlertTitle><AlertDescription className="text-xs">{notice}</AlertDescription></Alert> : null}
      {loading && !data ? <LoadingState /> : error || !data ? (
        <ErrorState onRetry={() => invalidate()} message={errorMessage ?? undefined} />
      ) : (<>
        <div className="booking-chip-row flex w-full justify-start gap-2 overflow-x-auto pb-1" role="group" aria-label="فلاتر حالة الحجز">
          {BOOKING_CHIPS.map((chip) => {
            const label = chip.id === 'awaiting-confirmation' && canWrite && pendingCount > 0 ? `${chip.label} (${formatNumber(pendingCount)})` : chip.label;
            const active = filters.chip === chip.id;
            return <button key={chip.id} type="button" aria-pressed={active} onClick={() => updateFilters({ ...filters, chip: chip.id })} className={cn('booking-chip min-h-12 lg:min-h-10 shrink-0 border px-3 text-sm font-medium', active ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-foreground hover:bg-muted')}>{label}</button>;
          })}
        </div>
        <Card className={cn('filter-card gap-3 py-4', filtersOpen && 'is-open')}>
          <CardContent id="bookings-advanced-filters" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <button type="button" className="filter-toggle flex min-h-11 items-center justify-between gap-2 border border-border bg-card px-3 text-sm font-semibold lg:hidden" aria-expanded={filtersOpen} aria-controls="bookings-advanced-filters" onClick={() => setFiltersOpen((open) => !open)}>
              <span>الفلاتر والترتيب{hasFilters ? ' · مفعّلة' : ''}</span>
              <span aria-hidden="true">{filtersOpen ? 'إخفاء' : 'إظهار'}</span>
            </button>
            <div className="field filter-search flex min-w-0 flex-col gap-1.5">
              <label htmlFor="bookings-search" className="field-label text-xs font-medium">البحث</label>
              <Input id="bookings-search" type="search" value={filters.search}
                placeholder="اسم الضيف، الجوال، رقم الحجز، الشقة..."
                onChange={(e) => updateFilters({ ...filters, search: e.target.value }, true)} />
            </div>
            <div className="field flex min-w-0 flex-col gap-1.5">
              <label htmlFor="bookings-apartment-filter" className="field-label text-xs font-medium">الشقة</label>
              <NativeSelect id="bookings-apartment-filter" className="w-full" value={filters.apartmentId}
                onChange={(e) => updateFilters({ ...filters, apartmentId: e.target.value })}>
                <NativeSelectOption value="all">كل الشقق</NativeSelectOption>
                {apartments.map((a) => <NativeSelectOption key={a.id} value={a.id}>{a.name}</NativeSelectOption>)}
              </NativeSelect>
            </div>
            <div className="field flex min-w-0 flex-col gap-1.5">
              <label htmlFor="bookings-coordinator-filter" className="field-label text-xs font-medium">المنسق</label>
              <NativeSelect id="bookings-coordinator-filter" className="w-full" value={filters.coordinatorId}
                onChange={(e) => updateFilters({ ...filters, coordinatorId: e.target.value })}>
                <NativeSelectOption value="all">كل المنسقين</NativeSelectOption>
                {coordinators.map((c) => <NativeSelectOption key={c.id} value={c.id}>{c.name}</NativeSelectOption>)}
              </NativeSelect>
            </div>
            <div className="field flex min-w-0 flex-col gap-1.5">
              <label htmlFor="bookings-source-filter" className="field-label text-xs font-medium">المصدر</label>
              <NativeSelect id="bookings-source-filter" className="w-full" value={filters.source}
                onChange={(e) => updateFilters({ ...filters, source: e.target.value as BookingFilters['source'] })}>
                <NativeSelectOption value="all">كل المصادر</NativeSelectOption>
                <NativeSelectOption value="whatsapp">واتساب</NativeSelectOption>
                <NativeSelectOption value="manual">يدوي</NativeSelectOption>
              </NativeSelect>
            </div>
            <div className="field flex min-w-0 flex-col gap-1.5">
              <label htmlFor="bookings-from-filter" className="field-label text-xs font-medium">من تاريخ</label>
              <Input id="bookings-from-filter" type="date" dir="ltr" max={filters.to || undefined} value={filters.from}
                onChange={(e) => updateFilters({ ...filters, from: e.target.value })} />
            </div>
            <div className="field flex min-w-0 flex-col gap-1.5">
              <label htmlFor="bookings-to-filter" className="field-label text-xs font-medium">إلى تاريخ</label>
              <Input id="bookings-to-filter" type="date" dir="ltr" min={filters.from || undefined} value={filters.to}
                onChange={(e) => updateFilters({ ...filters, to: e.target.value })} />
            </div>
            <div className="field flex min-w-0 flex-col gap-1.5">
              <label htmlFor="bookings-sort" className="field-label text-xs font-medium">الترتيب</label>
              <NativeSelect id="bookings-sort" className="w-full" value={filters.sort}
                onChange={(e) => updateFilters({ ...filters, sort: e.target.value as BookingSort })}>
                <NativeSelectOption value="urgency">الأهم أولًا</NativeSelectOption>
                <NativeSelectOption value="arrival">تاريخ الوصول</NativeSelectOption>
                <NativeSelectOption value="created">الأحدث إنشاءً</NativeSelectOption>
              </NativeSelect>
            </div>
            {hasFilters ? (
              <div className="flex items-end">
                <Button type="button" variant="outline" size="sm" onClick={() => updateFilters(DEFAULT_BOOKING_FILTERS)}>مسح الفلاتر</Button>
              </div>) : null}
          </CardContent>
        </Card>
        {filters.from && filters.to && filters.from > filters.to ? <p className="text-sm font-medium text-destructive" role="alert">تاريخ البداية بعد تاريخ النهاية. عدّل النطاق.</p> : null}
        <p className="text-xs text-muted-foreground" aria-live="polite">{formatNumber(filtered.length)} حجز مطابق</p>
        {bookings.length === 0 ? (
          <Card><CardContent><EmptyState icon="bookings" title="ما فيه حجوزات" description="ابدأ بإضافة أول حجز يدوي." /></CardContent></Card>
        ) : filtered.length === 0 ? (
          <Card><CardContent><EmptyState icon="search" title="ما فيه نتائج" description="ما فيه حجوزات تطابق البحث أو الفلاتر الحالية."
            action={<Button type="button" variant="outline" size="sm" onClick={() => updateFilters(DEFAULT_BOOKING_FILTERS)}>مسح الفلاتر</Button>} /></CardContent></Card>
        ) : (<>
          <Card className="table-card gap-0 overflow-hidden py-0">
              <Table className="bookings-table" aria-label="جدول الحجوزات"><caption className="sr-only">حجوزات الشقق مع الضيف والشقة والإقامة والإجمالي والحالة وإثبات الدفع</caption>
                <TableHeader><TableRow>
                  <TableHead scope="col">الضيف</TableHead><TableHead scope="col">الشقة</TableHead><TableHead scope="col">الإقامة</TableHead>
                  <TableHead scope="col" className="text-end">الإجمالي</TableHead><TableHead scope="col">الحالة</TableHead><TableHead scope="col">إثبات الدفع</TableHead><TableHead scope="col">الإجراءات</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {visible.map((booking) => {
                    const p = bookingStatusPresentation(booking);
                    return (
                      <TableRow key={booking.id} className={cn(booking.status === 'cancelled' && 'row-cancelled')}>
                        <TableCell data-label="الضيف"><div className="cell-stack flex min-w-0 flex-col gap-0.5">
                          <strong className="break-words text-xs font-semibold">{booking.guestName}</strong>
                          <span className="text-xs text-muted-foreground" dir="ltr">{booking.guestPhone}</span>
                          <span className="text-xs text-muted-foreground" dir="ltr">{booking.reference}</span>
                        </div></TableCell>
                        <TableCell data-label="الشقة"><div className="cell-stack flex min-w-0 flex-col gap-0.5">
                          <strong className="break-words text-xs font-semibold">{booking.apartmentName}</strong>
                          <span className="text-xs text-muted-foreground">{booking.coordinatorName || 'بدون منسق'}</span>
                        </div></TableCell>
                        <TableCell data-label="الإقامة"><div className="cell-stack flex min-w-0 flex-col gap-0.5">
                          <strong className="text-xs font-semibold"><bdi>{formatDateRangeAr(booking.checkIn, booking.checkOut)}</bdi></strong>
                          <span className="booking-stay-meta text-xs text-muted-foreground">{formatNights(booking.nights)} · {BOOKING_SOURCE_LABELS[booking.source]}</span>
                        </div></TableCell>
                        <TableCell data-label="الإجمالي" className="text-end tabular-nums"><strong className="font-heading text-sm font-semibold tabular-nums">{formatSar(booking.totalSar)}</strong></TableCell>
                        <TableCell data-label="الحالة"><div className="cell-stack flex min-w-0 flex-col items-start gap-1">
                          <StatusBadge status={booking.status} label={p.primaryLabel} tone={p.tone} />
                          {p.secondaryLabel ? <span className="text-xs text-muted-foreground">{p.secondaryLabel}</span> : null}
                          {p.showHoldExpiry && booking.holdExpiresAt ? <span className="text-xs text-muted-foreground">ينتهي التثبيت: {formatDateTimeAr(booking.holdExpiresAt)}</span> : null}
                        </div></TableCell>
                        <TableCell data-label="إثبات الدفع">
                          {!canWrite ? <span className="text-xs text-muted-foreground">غير متاح</span>
                            : needsConfirmation(booking) ? <span className="text-xs font-semibold">وصل — بانتظار المراجعة</span>
                            : booking.paymentProofUrl ? <span className="text-xs text-muted-foreground">مرفق</span>
                            : <span className="text-xs text-muted-foreground">بدون إثبات</span>}
                        </TableCell>
                        <TableCell data-label="الإجراءات">
                          <Button type="button" variant="outline" size="sm" onClick={() => openBooking(booking)}
                            aria-label={`تفاصيل حجز ${booking.guestName} ${booking.reference}`}>
                            {needsConfirmation(booking) && canWrite ? 'مراجعة الإثبات' : 'التفاصيل'}
                          </Button>
                        </TableCell>
                      </TableRow>);
                  })}
                </TableBody>
              </Table>
          </Card>
          {visibleCount < filtered.length ? (
            <Button type="button" variant="outline" onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}>
              عرض المزيد ({formatNumber(filtered.length - visibleCount)} متبقي)
            </Button>) : null}
        </>)}
      </>)}
      <BookingDetailDrawer booking={selected} onClose={closeDetail} />
      {formOpen ? <BookingFormModal apartments={apartments} coordinators={coordinators} bookings={bookings} onClose={() => setFormOpen(false)} /> : null}
    </div>
  );
}

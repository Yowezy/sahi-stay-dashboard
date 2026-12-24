import { useEffect, useMemo, useRef, useState } from 'react';
import { useData } from '../../app/DataProvider';
import { navigateHash, useHashParams } from '../../app/useHashRoute';
import { useRepoQuery } from '../../app/useRepoQuery';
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
import { Popover, PopoverContent, PopoverTrigger } from '../../components/ui/popover';
import { RadioGroup, RadioGroupItem } from '../../components/ui/radio-group';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '../../components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table';
import { Alert, AlertDescription, AlertTitle } from '../../components/ui/alert';
import { todayRiyadh } from '../../data/time';
import type { Apartment, Booking, Coordinator } from '../../data/types';
import { bookingIdFromPath } from '../../app/routes';
import { bookingStatusPresentation } from '../../shared/bookingStatusPresentation';
import { formatDateRangeAr, formatDateTimeAr, formatNights, formatNumber, formatSar } from '../../shared/format';
import { BOOKING_SOURCE_LABELS } from '../../shared/labels';
import { cn } from '@/lib/utils';
import { BookingDetailDrawer } from './BookingDetailDrawer';
import { BookingFormModal } from './BookingFormModal';
import { BOOKING_CHIPS, BOOKING_DATE_PRESETS, DEFAULT_BOOKING_FILTERS, filterBookings, parseBookingFilters, serializeBookingFilters, type BookingDatePreset, type BookingFilters, type BookingSort } from './bookingFilters';
import { confirmationCount, needsConfirmation } from './confirmationQueue';

const PAGE_SIZE = 20;

const SORT_LABELS: Record<BookingSort, string> = {
  urgency: 'الأهم أولًا',
  arrival: 'تاريخ الوصول',
  created: 'الأحدث إنشاءً',
};

function advancedFilterCount(filters: BookingFilters, includeSort: boolean): number {
  return [
    filters.preset !== 'all',
    filters.apartmentId !== 'all',
    filters.coordinatorId !== 'all',
    filters.source !== 'all',
    includeSort && filters.sort !== 'urgency',
  ].filter(Boolean).length;
}

/** Resets the advanced filters only; the status chip and search stay. */
function resetAdvancedFilters(filters: BookingFilters): BookingFilters {
  return {
    ...filters,
    preset: 'all',
    from: '',
    to: '',
    apartmentId: 'all',
    coordinatorId: 'all',
    source: 'all',
    sort: 'urgency',
  };
}

interface FilterFieldsProps {
  idPrefix: string;
  value: BookingFilters;
  onChange: (next: BookingFilters) => void;
  apartments: Apartment[];
  coordinators: Coordinator[];
  includeSort: boolean;
}

/** Shared advanced-filter fields: bottom Sheet on mobile, Popover on desktop. */
function FilterFields({ idPrefix, value, onChange, apartments, coordinators, includeSort }: FilterFieldsProps) {
  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="field-label mb-2 text-xs font-medium">التاريخ</legend>
        <RadioGroup
          value={value.preset}
          onValueChange={(preset) =>
            onChange({
              ...value,
              preset: preset as BookingDatePreset,
              from: preset === 'custom' ? value.from : '',
              to: preset === 'custom' ? value.to : '',
            })
          }
          className="grid grid-cols-2 gap-2"
          aria-label="التاريخ"
        >
          {BOOKING_DATE_PRESETS.map((preset) => (
            <label
              key={preset.id}
              htmlFor={`${idPrefix}-preset-${preset.id}`}
              className="flex min-h-11 cursor-pointer items-center gap-2 border border-border px-3 text-sm"
            >
              <RadioGroupItem id={`${idPrefix}-preset-${preset.id}`} value={preset.id} />
              {preset.label}
            </label>
          ))}
        </RadioGroup>
        {value.preset === 'custom' ? (
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="field-label text-xs font-medium">تاريخ الإقامة</span>
            <span className="text-xs leading-5 text-muted-foreground">يشمل الحجوزات المتداخلة مع النطاق</span>
            <div className="grid grid-cols-2 gap-2">
              <div className="field flex min-w-0 flex-col gap-1.5">
                <label htmlFor={`${idPrefix}-from`} className="field-label text-xs font-medium">من تاريخ</label>
                <Input id={`${idPrefix}-from`} type="date" dir="ltr" max={value.to || undefined} value={value.from}
                  onChange={(e) => onChange({ ...value, from: e.target.value })} />
              </div>
              <div className="field flex min-w-0 flex-col gap-1.5">
                <label htmlFor={`${idPrefix}-to`} className="field-label text-xs font-medium">إلى تاريخ</label>
                <Input id={`${idPrefix}-to`} type="date" dir="ltr" min={value.from || undefined} value={value.to}
                  onChange={(e) => onChange({ ...value, to: e.target.value })} />
              </div>
            </div>
          </div>
        ) : null}
      </fieldset>
      <div className="field flex min-w-0 flex-col gap-1.5">
        <label htmlFor={`${idPrefix}-apartment`} className="field-label text-xs font-medium">الشقة</label>
        <NativeSelect id={`${idPrefix}-apartment`} className="w-full" value={value.apartmentId}
          onChange={(e) => onChange({ ...value, apartmentId: e.target.value })}>
          <NativeSelectOption value="all">كل الشقق</NativeSelectOption>
          {apartments.map((a) => <NativeSelectOption key={a.id} value={a.id}>{a.name}</NativeSelectOption>)}
        </NativeSelect>
      </div>
      <div className="field flex min-w-0 flex-col gap-1.5">
        <label htmlFor={`${idPrefix}-coordinator`} className="field-label text-xs font-medium">المنسق</label>
        <NativeSelect id={`${idPrefix}-coordinator`} className="w-full" value={value.coordinatorId}
          onChange={(e) => onChange({ ...value, coordinatorId: e.target.value })}>
          <NativeSelectOption value="all">كل المنسقين</NativeSelectOption>
          {coordinators.map((c) => <NativeSelectOption key={c.id} value={c.id}>{c.name}</NativeSelectOption>)}
        </NativeSelect>
      </div>
      <div className="field flex min-w-0 flex-col gap-1.5">
        <label htmlFor={`${idPrefix}-source`} className="field-label text-xs font-medium">المصدر</label>
        <NativeSelect id={`${idPrefix}-source`} className="w-full" value={value.source}
          onChange={(e) => onChange({ ...value, source: e.target.value as BookingFilters['source'] })}>
          <NativeSelectOption value="all">كل المصادر</NativeSelectOption>
          <NativeSelectOption value="whatsapp">واتساب</NativeSelectOption>
          <NativeSelectOption value="manual">يدوي</NativeSelectOption>
        </NativeSelect>
      </div>
      {includeSort ? (
        <div className="field flex min-w-0 flex-col gap-1.5">
          <label htmlFor={`${idPrefix}-sort`} className="field-label text-xs font-medium">الترتيب</label>
          <NativeSelect id={`${idPrefix}-sort`} className="w-full" value={value.sort}
            onChange={(e) => onChange({ ...value, sort: e.target.value as BookingSort })}>
            <NativeSelectOption value="urgency">{SORT_LABELS.urgency}</NativeSelectOption>
            <NativeSelectOption value="arrival">{SORT_LABELS.arrival}</NativeSelectOption>
            <NativeSelectOption value="created">{SORT_LABELS.created}</NativeSelectOption>
          </NativeSelect>
        </div>
      ) : null}
    </div>
  );
}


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
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draft, setDraft] = useState<BookingFilters | null>(null);
  const activeChipRef = useRef<HTMLButtonElement | null>(null);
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
  const mobileFilterCount = advancedFilterCount(filters, true);
  const desktopFilterCount = advancedFilterCount(filters, false);
  const draftFilters = draft ?? filters;
  const draftCount = useMemo(
    () => filterBookings(bookings, draftFilters, today).length,
    [bookings, draftFilters, today],
  );
  const draftRangeInvalid = Boolean(
    draftFilters.preset === 'custom' && draftFilters.from && draftFilters.to && draftFilters.from > draftFilters.to,
  );
  const appliedChips: Array<{ id: string; label: string; removeLabel: string; onRemove: () => void }> = [];
  if (filters.preset !== 'all') {
    const presetLabel = BOOKING_DATE_PRESETS.find((preset) => preset.id === filters.preset)?.label ?? '';
    const rangeLabel = filters.preset === 'custom' && (filters.from || filters.to)
      ? `: ${filters.from || '…'} إلى ${filters.to || '…'}`
      : '';
    appliedChips.push({
      id: 'preset',
      label: `التاريخ: ${presetLabel}${rangeLabel}`,
      removeLabel: 'إزالة فلتر التاريخ',
      onRemove: () => updateFilters({ ...filters, preset: 'all', from: '', to: '' }),
    });
  }
  if (filters.apartmentId !== 'all') {
    appliedChips.push({
      id: 'apartment',
      label: `الشقة: ${apartments.find((a) => a.id === filters.apartmentId)?.name ?? 'شقة محددة'}`,
      removeLabel: 'إزالة فلتر الشقة',
      onRemove: () => updateFilters({ ...filters, apartmentId: 'all' }),
    });
  }
  if (filters.coordinatorId !== 'all') {
    appliedChips.push({
      id: 'coordinator',
      label: `المنسق: ${coordinators.find((c) => c.id === filters.coordinatorId)?.name ?? 'منسق محدد'}`,
      removeLabel: 'إزالة فلتر المنسق',
      onRemove: () => updateFilters({ ...filters, coordinatorId: 'all' }),
    });
  }
  if (filters.source !== 'all') {
    appliedChips.push({
      id: 'source',
      label: `المصدر: ${BOOKING_SOURCE_LABELS[filters.source]}`,
      removeLabel: 'إزالة فلتر المصدر',
      onRemove: () => updateFilters({ ...filters, source: 'all' }),
    });
  }
  if (filters.sort !== 'urgency') {
    appliedChips.push({
      id: 'sort',
      label: `الترتيب: ${SORT_LABELS[filters.sort]}`,
      removeLabel: 'إزالة فلتر الترتيب',
      onRemove: () => updateFilters({ ...filters, sort: 'urgency' }),
    });
  }

  // Keep the pressed status chip visible inside the scrollable mobile row.
  useEffect(() => {
    const chip = activeChipRef.current;
    if (chip && typeof chip.scrollIntoView === 'function') {
      chip.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    }
  }, [filters.chip]);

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
        <div className="bookings-toolbar flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
          <div className="field filter-search flex min-w-0 flex-col gap-1.5 lg:w-64 lg:shrink-0">
            <label htmlFor="bookings-search" className="field-label sr-only text-xs font-medium">البحث</label>
            <div className="search-field relative">
              <span className="search-field-icon" aria-hidden="true"><Icon name="search" size={18} /></span>
              <Input id="bookings-search" type="search" value={filters.search}
              placeholder="اسم الضيف، الجوال، رقم الحجز، الشقة..."
              onChange={(e) => updateFilters({ ...filters, search: e.target.value }, true)} />
            </div>
          </div>
          <div className="flex min-w-0 items-center gap-2 lg:flex-1">
            <div className="booking-chip-row flex min-w-0 flex-1 justify-start gap-2 overflow-x-auto py-1 lg:flex-wrap lg:overflow-visible lg:py-0" role="group" aria-label="فلاتر حالة الحجز">
              {BOOKING_CHIPS.map((chip) => {
                const label = chip.id === 'awaiting-confirmation' && canWrite && pendingCount > 0 ? `${chip.label} (${formatNumber(pendingCount)})` : chip.label;
                const active = filters.chip === chip.id;
                return <button key={chip.id} ref={active ? activeChipRef : undefined} type="button" aria-pressed={active} onClick={() => updateFilters({ ...filters, chip: chip.id })} className={cn('booking-chip min-h-12 lg:min-h-10 shrink-0 border px-3 text-sm font-medium', active ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-foreground hover:bg-muted')}>{label}</button>;
              })}
            </div>
            <Button type="button" variant="outline" data-testid="bookings-filters-mobile"
              className="shrink-0 lg:hidden"
              aria-label={mobileFilterCount > 0 ? `فلاتر، ${formatNumber(mobileFilterCount)} مفعّلة` : 'فلاتر'}
              onClick={() => { setDraft(filters); setSheetOpen(true); }}>
              <Icon name="filter" size={20} />
              فلاتر
              {mobileFilterCount > 0 ? <Badge aria-hidden="true">{formatNumber(mobileFilterCount)}</Badge> : null}
            </Button>
          </div>
          <div className="hidden items-center gap-2 lg:flex">
            <label htmlFor="bookings-sort" className="field-label text-xs font-medium">الترتيب</label>
            <NativeSelect id="bookings-sort" className="w-44" value={filters.sort}
              onChange={(e) => updateFilters({ ...filters, sort: e.target.value as BookingSort })}>
              <NativeSelectOption value="urgency">{SORT_LABELS.urgency}</NativeSelectOption>
              <NativeSelectOption value="arrival">{SORT_LABELS.arrival}</NativeSelectOption>
              <NativeSelectOption value="created">{SORT_LABELS.created}</NativeSelectOption>
            </NativeSelect>
          </div>
          <div className="hidden lg:block">
            <Popover>
              <PopoverTrigger asChild>
                <Button type="button" variant="outline" data-testid="bookings-filters-desktop"
                  aria-label={desktopFilterCount > 0 ? `فلاتر، ${formatNumber(desktopFilterCount)} مفعّلة` : 'فلاتر'}>
                  <Icon name="filter" size={18} />
                  فلاتر
                  {desktopFilterCount > 0 ? <Badge aria-hidden="true">{formatNumber(desktopFilterCount)}</Badge> : null}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" aria-label="فلاتر" className="max-h-[calc(100dvh-8rem)] w-80 overflow-y-auto">
                <FilterFields idPrefix="bookings-desktop" value={filters}
                  onChange={(next) => updateFilters(next)}
                  apartments={apartments} coordinators={coordinators} includeSort={false} />
              </PopoverContent>
            </Popover>
          </div>
        </div>
        <Sheet open={sheetOpen} onOpenChange={(open) => { setSheetOpen(open); if (open) setDraft(filters); }}>
          <SheetContent side="bottom" className="max-h-[92dvh]">
            <SheetHeader className="px-4 pt-4 pb-2">
              <SheetTitle className="flex items-center gap-2"><Icon name="filter" size={20} />فلاتر</SheetTitle>
              <SheetDescription className="sr-only">اختر الفلاتر ثم اعرض النتائج</SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-2">
              <FilterFields idPrefix="bookings-mobile" value={draftFilters}
                onChange={(next) => setDraft(next)}
                apartments={apartments} coordinators={coordinators} includeSort />
              {draftRangeInvalid ? <p className="mt-3 text-sm font-medium text-destructive" role="alert">تاريخ البداية بعد تاريخ النهاية. عدّل النطاق.</p> : null}
            </div>
            <SheetFooter className="flex-row px-4 pt-2 pb-4">
              <Button type="button" variant="ghost" onClick={() => setDraft(resetAdvancedFilters(draftFilters))}>إعادة تعيين</Button>
              <Button type="button" className="flex-1" disabled={draftRangeInvalid}
                onClick={() => { updateFilters(draftFilters); setSheetOpen(false); }}>
                عرض النتائج ({formatNumber(draftCount)})
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
        {appliedChips.length > 0 ? (
          <div className="applied-filters flex flex-wrap items-center gap-2" role="group" aria-label="الفلاتر المفعّلة">
            {appliedChips.map((chip) => (
              <span key={chip.id} className="applied-filter-chip inline-flex items-center gap-1 border border-border bg-card ps-3 text-xs font-medium">
                <bdi>{chip.label}</bdi>
                <button type="button" aria-label={chip.removeLabel} onClick={chip.onRemove}
                  className="applied-filter-remove inline-flex min-h-11 min-w-11 items-center justify-center text-sm lg:min-h-7 lg:min-w-7">
                  <Icon name="close" size={16} />
                </button>
              </span>
            ))}
            <Button type="button" variant="ghost" size="sm" onClick={() => updateFilters(DEFAULT_BOOKING_FILTERS)}><Icon name="close" size={16} />مسح الكل</Button>
          </div>
        ) : null}
        {filters.preset === 'custom' && filters.from && filters.to && filters.from > filters.to ? <p className="text-sm font-medium text-destructive" role="alert">تاريخ البداية بعد تاريخ النهاية. عدّل النطاق.</p> : null}
        <p className="text-xs text-muted-foreground" aria-live="polite">{formatNumber(filtered.length)} حجز مطابق</p>
        {bookings.length === 0 ? (
          <Card><CardContent><EmptyState icon="bookings" title="ما فيه حجوزات" description="ابدأ بإضافة أول حجز يدوي." /></CardContent></Card>
        ) : filtered.length === 0 ? (
          <Card><CardContent><EmptyState icon="search" title="ما فيه نتائج" description="ما فيه حجوزات تطابق البحث أو الفلاتر الحالية."
            action={<Button type="button" variant="outline" size="sm" onClick={() => updateFilters(DEFAULT_BOOKING_FILTERS)}><Icon name="filter" size={16} />مسح الفلاتر</Button>} /></CardContent></Card>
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

import { lazy, Suspense, useMemo, useState } from 'react';
import { useData } from '../../app/DataProvider';
import { useRepoQuery } from '../../app/useRepoQuery';
import { useToast } from '../../app/ToastProvider';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { EmptyState, ErrorState, LoadingState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import { ReadOnlyNotice } from '../../components/ReadOnlyNotice';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader } from '../../components/ui/card';
import { toArabicErrorMessage } from '../../data/api/errors';
import { todayRiyadh } from '../../data/time';
import type { Apartment } from '../../data/types';
import { formatPricePerNight } from '../../shared/format';
import { coordinatePinUrl } from '../../shared/validation';
import { ApartmentCalendar } from './ApartmentCalendar';

const ApartmentFormModal = lazy(() =>
  import('./ApartmentFormModal').then((module) => ({ default: module.ApartmentFormModal })),
);

export function ApartmentsPage() {
  const { repositories, invalidate } = useData();
  const { toast } = useToast();
  const today = todayRiyadh();
  const canEdit = repositories.capabilities.editApartments;
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Apartment | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Apartment | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const { data, loading, error, errorMessage } = useRepoQuery(
    () =>
      Promise.all([repositories.apartments.list(), repositories.bookings.list()]).then(
        ([apartments, bookings]) => ({ apartments, bookings }),
      ),
    [],
  );

  const apartments = useMemo(() => data?.apartments ?? [], [data]);
  const bookings = data?.bookings ?? [];

  function openCreate() {
    if (!canEdit) return;
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(apartment: Apartment) {
    if (!canEdit) return;
    setEditing(apartment);
    setFormOpen(true);
  }

  function askDelete(apartment: Apartment) {
    if (!canEdit) return;
    setDeleteError('');
    setDeleteTarget(apartment);
  }

  async function handleDelete() {
    if (!deleteTarget || !canEdit || deleting) return;
    const target = deleteTarget;
    setDeleting(true);
    setDeleteError('');
    try {
      await repositories.apartments.delete(target.id);
      setDeleteTarget(null);
      toast(`تم حذف ${target.name}.`);
      invalidate();
    } catch (caught) {
      setDeleteError(toArabicErrorMessage(caught));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="page flex flex-col gap-5">
      <PageHeader
        eyebrow="الوحدات"
        title="الشقق"
        description="بيانات الشقق وروابط مواقعها وأسعار الليلة وتقويم الإتاحة للأيام القادمة."
        actions={
          canEdit ? (
            <Button type="button" onClick={openCreate}>
              <Icon name="plus" size={16} />
              شقة جديدة
            </Button>
          ) : null
        }
      />

      {!canEdit ? <ReadOnlyNotice /> : null}

      {loading && !data ? (
        <LoadingState />
      ) : error || !data ? (
        <ErrorState onRetry={() => invalidate()} message={errorMessage ?? undefined} />
      ) : apartments.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              icon="apartments"
              title="ما فيه شقق"
              description="أضف أول شقة مع رابط موقعها وسعر الليلة."
              action={
                canEdit ? (
                  <Button type="button" size="sm" onClick={openCreate}>
                    إضافة شقة
                  </Button>
                ) : undefined
              }
            />
          </CardContent>
        </Card>
      ) : (
        <ul className="card-grid grid grid-cols-1 gap-4 lg:grid-cols-2" aria-label="قائمة الشقق">
          {apartments.map((apartment) => {
            const pinUrl = coordinatePinUrl(apartment.latitude, apartment.longitude);
            const textLocation = apartment.locationUrl.trim();
            return (
            <li key={apartment.id} className="min-w-0">
              <Card className="apartment-card h-full gap-4 py-4" role="article" aria-label={apartment.name}>
                <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 px-4">
                  <div className="min-w-0">
                    <h2 className="card-title break-words font-heading text-base font-bold">
                      {apartment.name}
                    </h2>
                    <p className="card-subtitle mt-1 text-[11px] leading-5 text-muted-foreground">
                      {[apartment.district, apartment.city].filter(Boolean).join('، ')}
                    </p>
                  </div>
                  <strong className="font-heading text-base font-bold text-foreground">
                    {formatPricePerNight(apartment.pricePerNightSar)}
                  </strong>
                </CardHeader>
                <CardContent className="flex flex-col gap-3 px-4">
                  <ul className="flex flex-wrap gap-1.5" aria-label="تفاصيل الشقة">
                    <li>
                      <Badge variant="outline" className="text-[10px]">
                        {apartment.maxGuests} ضيوف
                      </Badge>
                    </li>
                    <li>
                      <Badge variant="outline" className="text-[10px]">
                        {apartment.bedrooms} غرف نوم
                      </Badge>
                    </li>
                    <li>
                      <Badge variant="outline" className="text-[10px]">
                        {apartment.bathrooms} حمامات
                      </Badge>
                    </li>
                  </ul>

                  {pinUrl ? (
                    <a
                      href={pinUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex w-fit max-w-full items-center gap-1.5 text-[11px] font-semibold text-foreground underline-offset-4 hover:underline"
                      aria-label={`فتح دبوس ${apartment.name} على الخريطة`}
                    >
                      <Icon name="pin" size={15} className="shrink-0" />
                      <span>دبوس الإحداثيات</span>
                    </a>
                  ) : textLocation ? (
                    <a
                      href={textLocation}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex w-fit max-w-full items-center gap-1.5 text-[11px] font-semibold text-foreground underline-offset-4 hover:underline"
                      aria-label={`فتح موقع ${apartment.name} على الخريطة`}
                    >
                      <Icon name="pin" size={15} className="shrink-0" />
                      <span className="truncate" dir="ltr">
                        {textLocation}
                      </span>
                      <Icon name="external" size={14} className="shrink-0" />
                    </a>
                  ) : null}

                  {apartment.notes ? (
                    <p className="text-[11px] leading-5 text-muted-foreground">{apartment.notes}</p>
                  ) : null}

                  <div className="flex flex-col gap-1.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">
                      الإتاحة — الأيام القادمة
                    </span>
                    <ApartmentCalendar
                      apartmentId={apartment.id}
                      bookings={bookings}
                      blockedDates={apartment.blockedDates}
                      today={today}
                      days={14}
                    />
                  </div>

                  {canEdit ? (
                    <div className="mt-auto flex flex-wrap items-center gap-2 border-t pt-3">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEdit(apartment)}
                        aria-label={`تعديل ${apartment.name}`}
                      >
                        <Icon name="edit" size={14} />
                        تعديل
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => askDelete(apartment)}
                        aria-label={`حذف ${apartment.name}`}
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Icon name="trash" size={14} />
                        حذف
                      </Button>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            </li>
            );
          })}
        </ul>
      )}

      {formOpen ? (
        <Suspense fallback={null}>
          <ApartmentFormModal
            apartment={editing}
            bookings={bookings}
            onClose={() => {
              setFormOpen(false);
              setEditing(null);
            }}
          />
        </Suspense>
      ) : null}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="حذف الشقة؟"
        message={
          deleteTarget ? (
            <>
              <p>
                راح يتم حذف <strong>{deleteTarget.name}</strong> من قائمة الشقق.
              </p>
              <p className="confirm-note">
                ما يمكن حذف شقة عليها حجوزات قادمة نشطة (بانتظار الدفع أو مؤكدة).
              </p>
            </>
          ) : null
        }
        confirmLabel="حذف الشقة"
        cancelLabel="تراجع"
        tone="danger"
        busy={deleting}
        error={deleteError}
        onConfirm={handleDelete}
        onClose={() => {
          if (!deleting) {
            setDeleteTarget(null);
            setDeleteError('');
          }
        }}
      />
    </div>
  );
}

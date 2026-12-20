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
import type { Coordinator } from '../../data/types';

const CoordinatorFormModal = lazy(() =>
  import('./CoordinatorFormModal').then((module) => ({
    default: module.CoordinatorFormModal,
  })),
);

export function CoordinatorsPage() {
  const { repositories, invalidate } = useData();
  const { toast } = useToast();
  const canEdit = repositories.capabilities.editCoordinators;
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Coordinator | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Coordinator | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const { data, loading, error, errorMessage } = useRepoQuery(
    () =>
      Promise.all([repositories.coordinators.list(), repositories.apartments.list()]).then(
        ([coordinators, apartments]) => ({ coordinators, apartments }),
      ),
    [],
  );

  const coordinators = data?.coordinators ?? [];
  const apartments = data?.apartments ?? [];
  const apartmentNameById = useMemo(
    () => new Map(apartments.map((apartment) => [apartment.id, apartment.name])),
    [apartments],
  );

  function openCreate() {
    if (!canEdit) return;
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(coordinator: Coordinator) {
    if (!canEdit) return;
    setEditing(coordinator);
    setFormOpen(true);
  }

  function askDelete(coordinator: Coordinator) {
    if (!canEdit) return;
    setDeleteError('');
    setDeleteTarget(coordinator);
  }

  async function handleDelete() {
    if (!deleteTarget || !canEdit || deleting) return;
    const target = deleteTarget;
    setDeleting(true);
    setDeleteError('');
    try {
      await repositories.coordinators.delete(target.id);
      setDeleteTarget(null);
      toast(`تم حذف المنسق ${target.name}.`);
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
        eyebrow="فريق التشغيل"
        title="المنسقون"
        description="بيانات المنسقين الذين يتابعون الحجوزات وتأكيد التحويلات والشقق المسندة إليهم."
        actions={
          canEdit ? (
            <Button type="button" onClick={openCreate}>
              <Icon name="plus" size={16} />
              منسق جديد
            </Button>
          ) : null
        }
      />

      {!canEdit ? <ReadOnlyNotice /> : null}

      {loading && !data ? (
        <LoadingState />
      ) : error || !data ? (
        <ErrorState onRetry={() => invalidate()} message={errorMessage ?? undefined} />
      ) : coordinators.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              icon="coordinators"
              title="ما فيه منسقين"
              description="أضف أول منسق لمتابعة الحجوزات."
              action={
                canEdit ? (
                  <Button type="button" size="sm" onClick={openCreate}>
                    إضافة منسق
                  </Button>
                ) : undefined
              }
            />
          </CardContent>
        </Card>
      ) : (
        <ul className="card-grid grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="قائمة المنسقين">
          {coordinators.map((coordinator) => {
            const assignedNames = coordinator.apartmentIds
              .map((id) => apartmentNameById.get(id))
              .filter((name): name is string => Boolean(name));
            return (
              <li key={coordinator.id} className="min-w-0">
                <Card
                  className="coordinator-card h-full gap-4 py-4"
                  role="article"
                  aria-label={coordinator.name}
                >
                  <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 px-4">
                    <div className="min-w-0">
                      <h2 className="card-title break-words font-heading text-base font-bold">
                        {coordinator.name}
                      </h2>
                      <p className="mt-1 text-[11px] text-muted-foreground">{coordinator.role}</p>
                    </div>
                    <Badge variant="outline" className="text-[10px]">
                      {coordinator.apartmentIds.length === 0
                        ? 'كل الشقق'
                        : `${coordinator.apartmentIds.length} شقق`}
                    </Badge>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3 px-4">
                    <a
                      href={`tel:${coordinator.phone}`}
                      className="inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-foreground underline-offset-4 hover:underline"
                      dir="ltr"
                      aria-label={`اتصال بالمنسق ${coordinator.name}`}
                    >
                      <Icon name="phone" size={15} />
                      {coordinator.phone}
                    </a>

                    <div className="flex flex-col gap-1.5">
                      <span className="text-[11px] font-semibold text-muted-foreground">
                        الشقق المسندة
                      </span>
                      {assignedNames.length === 0 ? (
                        <p className="text-[11px] text-muted-foreground">كل الشقق</p>
                      ) : (
                        <ul className="flex flex-wrap gap-1.5">
                          {assignedNames.map((name) => (
                            <li key={name}>
                              <Badge variant="secondary" className="h-auto text-[10px]">
                                {name}
                              </Badge>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {coordinator.notes ? (
                      <p className="text-[11px] leading-5 text-muted-foreground">
                        {coordinator.notes}
                      </p>
                    ) : null}

                    {canEdit ? (
                      <div className="mt-auto flex flex-wrap items-center gap-2 border-t pt-3">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEdit(coordinator)}
                          aria-label={`تعديل ${coordinator.name}`}
                        >
                          <Icon name="edit" size={14} />
                          تعديل
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => askDelete(coordinator)}
                          aria-label={`حذف ${coordinator.name}`}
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
          <CoordinatorFormModal
            coordinator={editing}
            apartments={apartments}
            onClose={() => {
              setFormOpen(false);
              setEditing(null);
            }}
          />
        </Suspense>
      ) : null}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="حذف المنسق؟"
        message={
          deleteTarget ? (
            <>
              <p>
                راح يتم حذف <strong>{deleteTarget.name}</strong> من قائمة المنسقين.
              </p>
              <p className="confirm-note">
                ما يمكن حذف منسق ما زال عليه حجوزات قادمة نشطة. حوّل الحجوزات لمنسق آخر أولاً.
              </p>
            </>
          ) : null
        }
        confirmLabel="حذف المنسق"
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

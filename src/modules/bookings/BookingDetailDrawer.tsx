import { useEffect, useState } from 'react';
import { useData } from '../../app/DataProvider';
import { useToast } from '../../app/ToastProvider';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Icon } from '../../components/Icon';
import { StatusBadge } from '../../components/StatusBadge';
import { Button } from '../../components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '../../components/ui/sheet';
import { Separator } from '../../components/ui/separator';
import { Textarea } from '../../components/ui/textarea';
import { toArabicErrorMessage } from '../../data/api/errors';
import type { Booking } from '../../data/types';
import { bookingStatusPresentation } from '../../shared/bookingStatusPresentation';
import {
  formatDateRangeAr,
  formatDateTimeAr,
  formatNights,
  formatSar,
} from '../../shared/format';
import { BOOKING_SOURCE_LABELS, CONFIRMATION_DELIVERY_LABELS } from '../../shared/labels';
import { needsConfirmation } from './confirmationQueue';
import { ProofViewer } from './ProofViewer';

export type BookingDecision = 'confirmed' | 'rejected' | 'cancelled';

interface BookingDetailDrawerProps {
  booking: Booking | null;
  onClose: () => void;
  /** Queue position label, e.g. «1 من 3», when reviewing the confirmation queue. */
  queueLabel?: string;
  onSkip?: () => void;
  /** Called after a successful confirm/reject/cancel so a queue can advance. */
  onDecided?: (booking: Booking, decision: BookingDecision) => void;
}

const REJECT_PRESETS = [
  'المبلغ المحوّل غير مطابق للمبلغ المطلوب.',
  'لم يصل التحويل إلى الحساب بعد.',
  'صورة الإثبات غير واضحة، أرسل صورة أوضح.',
];

function phoneLinks(phone: string): { tel: string; whatsapp: string } {
  const digits = phone.replace(/\D/g, '');
  const international = digits.startsWith('966')
    ? digits
    : digits.startsWith('0')
      ? `966${digits.slice(1)}`
      : digits;
  return { tel: `tel:+${international}`, whatsapp: `https://wa.me/${international}` };
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="booking-fact flex min-w-0 flex-col gap-0.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="break-words text-xs font-medium leading-5">{children}</span>
    </div>
  );
}

export function BookingDetailDrawer({
  booking: initialBooking,
  onClose,
  queueLabel,
  onSkip,
  onDecided,
}: BookingDetailDrawerProps) {
  const { repositories, invalidate } = useData();
  const { toast } = useToast();
  const canWrite = repositories.capabilities.updateBookingStatus;
  const [booking, setBooking] = useState<Booking | null>(initialBooking);
  const [busy, setBusy] = useState<'confirm' | 'reject' | 'cancel' | 'resend' | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelError, setCancelError] = useState('');

  useEffect(() => {
    setBooking(initialBooking);
    setRejectOpen(false);
    setRejectReason('');
    setRejectError('');
    setCancelOpen(false);
    setCancelError('');
    if (!initialBooking) return;
    let active = true;
    // Detail fetch mints a fresh signed proof URL and proof metadata.
    repositories.bookings
      .get(initialBooking.id)
      .then((detail) => {
        if (active && detail) setBooking(detail);
      })
      .catch(() => {
        // List data remains usable; proof viewer can refresh on demand.
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialBooking?.id]);

  if (!booking) return null;

  const presentation = bookingStatusPresentation(booking);
  const inQueue = needsConfirmation(booking);
  const links = phoneLinks(booking.guestPhone);
  const claimedAt = booking.paymentProofReceivedAt ?? booking.paymentClaimedAt;

  async function refreshDetail(): Promise<Booking | null> {
    const detail = await repositories.bookings.get(booking!.id);
    if (detail) setBooking(detail);
    return detail;
  }

  async function handleConfirm() {
    if (!canWrite || busy) return;
    setBusy('confirm');
    try {
      const confirmed = await repositories.bookings.confirm(booking!.id);
      setBooking(confirmed);
      toast(`تم تأكيد الحجز ${confirmed.reference} — أُرسل التأكيد للضيف.`);
      invalidate();
      if (onDecided) onDecided(confirmed, 'confirmed');
      else onClose();
    } catch (caught) {
      toast(toArabicErrorMessage(caught), 'error');
    } finally {
      setBusy(null);
    }
  }

  async function handleReject() {
    if (!canWrite || busy) return;
    const reason = rejectReason.trim();
    if (reason.length < 3 || reason.length > 500) {
      setRejectError('اكتب سبب الرفض من 3 إلى 500 حرف.');
      return;
    }
    if (/https?:\/\/|www\./i.test(reason)) {
      setRejectError('ما مسموح تحط روابط في سبب الرفض.');
      return;
    }
    setBusy('reject');
    setRejectError('');
    try {
      const rejected = await repositories.bookings.rejectProof(booking!.id, reason);
      setBooking(rejected);
      toast(`رُفض إثبات الحجز ${rejected.reference} — أُبلغ الضيف بالسبب.`);
      invalidate();
      if (onDecided) onDecided(rejected, 'rejected');
      else onClose();
    } catch (caught) {
      setRejectError(toArabicErrorMessage(caught));
    } finally {
      setBusy(null);
    }
  }

  async function handleCancel() {
    if (!canWrite || busy) return;
    setBusy('cancel');
    setCancelError('');
    try {
      const cancelled = await repositories.bookings.cancel(booking!.id);
      setBooking(cancelled);
      setCancelOpen(false);
      toast(`تم إلغاء الحجز ${cancelled.reference}.`);
      invalidate();
      if (onDecided) onDecided(cancelled, 'cancelled');
      else onClose();
    } catch (caught) {
      setCancelError(toArabicErrorMessage(caught));
    } finally {
      setBusy(null);
    }
  }

  async function handleResend() {
    if (!canWrite || busy) return;
    setBusy('resend');
    try {
      const resent = await repositories.bookings.resendConfirmation(booking!.id);
      setBooking(resent);
      toast(
        resent.confirmationDelivery === 'sent'
          ? `تم إعادة إرسال تأكيد الحجز ${resent.reference}.`
          : `إعادة إرسال تأكيد الحجز ${resent.reference} قيد الإرسال.`,
      );
      invalidate();
    } catch (caught) {
      toast(toArabicErrorMessage(caught), 'error');
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <Sheet
        open
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !busy) onClose();
        }}
      >
        <SheetContent
          side="left"
          showCloseButton={false}
          className="booking-detail-drawer h-[100dvh] gap-0 overflow-hidden p-0"
          aria-label={`تفاصيل الحجز ${booking.reference}`}
        >
          <SheetHeader className="flex shrink-0 flex-row items-center justify-between gap-3 border-b px-4 py-3 text-start sm:px-5">
            <div className="flex min-w-0 items-center gap-2">
              <SheetTitle className="min-w-0 truncate font-heading text-sm font-semibold sm:text-base">
                {booking.guestName}
              </SheetTitle>
              <StatusBadge
                status={booking.status}
                label={presentation.primaryLabel}
                tone={presentation.tone}
              />
              {queueLabel ? (
                <span className="shrink-0 text-xs text-muted-foreground">{queueLabel}</span>
              ) : null}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="shrink-0"
              onClick={onClose}
              aria-label="إغلاق تفاصيل الحجز"
            >
              <Icon name="close" size={17} />
            </Button>
          </SheetHeader>
          <SheetDescription className="sr-only">
            تفاصيل الحجز {booking.reference} وإثبات الدفع والإجراءات
          </SheetDescription>

          <div className="booking-detail-body min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
            <section aria-label="نظرة عامة" className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Fact label="الشقة">{booking.apartmentName}</Fact>
                <Fact label="الإقامة">
                  {formatDateRangeAr(booking.checkIn, booking.checkOut)} ·{' '}
                  {formatNights(booking.nights)}
                </Fact>
                <Fact label="المبلغ المتوقع">
                  <strong className="font-heading text-base">{formatSar(booking.totalSar)}</strong>
                </Fact>
                <Fact label="رقم الحجز">
                  <span dir="ltr">{booking.reference}</span>
                </Fact>
                <Fact label="المصدر">{BOOKING_SOURCE_LABELS[booking.source]}</Fact>
                <Fact label="المنسق">{booking.coordinatorName || 'بدون منسق'}</Fact>
                <Fact label="جوال الضيف">
                  <span dir="ltr">{booking.guestPhone}</span>
                </Fact>
                {claimedAt ? (
                  <Fact label="وصل الإثبات">{formatDateTimeAr(claimedAt)}</Fact>
                ) : null}
                {booking.status === 'awaiting-payment' && booking.paymentStatus === 'unpaid' && booking.holdExpiresAt ? (
                  <Fact label="ينتهي التثبيت">{formatDateTimeAr(booking.holdExpiresAt)}</Fact>
                ) : null}
              </div>
              {booking.notes ? (
                <p className="text-xs leading-5 text-muted-foreground">{booking.notes}</p>
              ) : null}
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={links.tel}
                  className="action-link inline-flex min-h-11 items-center gap-1 border border-border px-3 text-xs font-medium transition-colors hover:bg-muted"
                >
                  <Icon name="phone" size={14} />
                  اتصال بالضيف
                </a>
                <a
                  href={links.whatsapp}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="action-link inline-flex min-h-11 items-center gap-1 border border-border px-3 text-xs font-medium transition-colors hover:bg-muted"
                >
                  <Icon name="whatsapp" size={14} />
                  واتساب الضيف
                </a>
              </div>
            </section>

            {canWrite && (inQueue || booking.paymentProofUrl) ? (<>
              <Separator className="my-5" />
              <section aria-label="الدفع والإثبات" className=" flex flex-col gap-2">
                <h3 className="font-heading text-sm font-semibold">الدفع والإثبات</h3>
                <ProofViewer booking={booking} onRefresh={refreshDetail} />
              </section>
            </>) : null}

            {booking.status === 'confirmed' ? (<>
              <Separator className="my-5" />
              <section aria-label="الإرسال" className=" flex flex-col gap-2">
                <h3 className="font-heading text-sm font-semibold">الإرسال</h3>
                <p className="text-xs leading-5 text-muted-foreground">
                  {booking.confirmationDelivery === 'sent'
                    ? 'وصل تأكيد الحجز للضيف.'
                    : booking.confirmationDelivery
                      ? CONFIRMATION_DELIVERY_LABELS[booking.confirmationDelivery]
                      : 'حالة إرسال التأكيد غير معروفة لهذا الحجز القديم.'}
                </p>
              </section>
            </>) : null}

            <Separator className="my-5" />
            <section aria-label="النشاط" className=" flex flex-col gap-1">
              <h3 className="font-heading text-sm font-semibold">النشاط</h3>
              <p className="text-xs leading-5 text-muted-foreground">
                أُنشئ الحجز: {formatDateTimeAr(booking.createdAt)}
              </p>
              {claimedAt ? (
                <p className="text-xs leading-5 text-muted-foreground">
                  وصل إثبات الدفع: {formatDateTimeAr(claimedAt)}
                </p>
              ) : null}
              <p className="text-xs leading-5 text-muted-foreground">
                آخر تحديث: {formatDateTimeAr(booking.updatedAt)}
              </p>
            </section>

            {rejectOpen ? (
              <section
                aria-label="رفض الإثبات"
                className="mt-5 flex flex-col gap-2 border border-border bg-muted/30 p-3"
              >
                <h3 className="font-heading text-sm font-semibold">رفض الإثبات وطلب إثبات آخر</h3>
                <p className="text-xs leading-5 text-muted-foreground">
                  يصل السبب للضيف كما تكتبه، ويبقى الحجز بانتظار الدفع مع تمديد التثبيت.
                </p>
                <div className="flex flex-wrap gap-2">
                  {REJECT_PRESETS.map((preset) => (
                    <Button
                      key={preset}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setRejectReason(preset)}
                    >
                      {preset}
                    </Button>
                  ))}
                </div>
                <label htmlFor="reject-proof-reason" className="text-xs font-medium">
                  سبب الرفض
                </label>
                <Textarea
                  id="reject-proof-reason"
                  value={rejectReason}
                  maxLength={500}
                  rows={3}
                  onChange={(event) => setRejectReason(event.target.value)}
                  placeholder="اكتب السبب الذي سيصل للضيف…"
                />
                {rejectError ? (
                  <p role="alert" className="text-xs font-medium text-destructive">
                    {rejectError}
                  </p>
                ) : null}
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => void handleReject()}
                    disabled={busy !== null}
                  >
                    {busy === 'reject' ? 'جاري الرفض…' : 'رفض الإثبات وإبلاغ الضيف'}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setRejectOpen(false)}
                    disabled={busy !== null}
                  >
                    تراجع
                  </Button>
                </div>
              </section>
            ) : null}
          </div>

          {canWrite ? (
            <footer className="booking-detail-actions flex shrink-0 flex-wrap items-center gap-2 border-t bg-background px-4 py-3 sm:px-5">
              {booking.status === 'awaiting-payment' ? (
                <Button
                  type="button"
                  className="booking-confirm-button min-h-11 flex-1 sm:flex-none"
                  onClick={() => void handleConfirm()}
                  disabled={busy !== null}
                  aria-label={`تأكيد الحجز ${booking.reference}`}
                >
                  <Icon name="confirm" size={16} />
                  {busy === 'confirm' ? 'جاري التأكيد…' : 'تأكيد الحجز'}
                </Button>
              ) : null}
              {inQueue && !rejectOpen ? (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  onClick={() => setRejectOpen(true)}
                  disabled={busy !== null}
                >
                  رفض الإثبات
                </Button>
              ) : null}
              {booking.status === 'confirmed' &&
              booking.confirmationDelivery !== null &&
              booking.confirmationDelivery !== 'sent' ? (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  onClick={() => void handleResend()}
                  disabled={busy !== null}
                >
                  <Icon name="refresh" size={14} />
                  {busy === 'resend' ? 'جاري الإرسال…' : 'إعادة إرسال التأكيد'}
                </Button>
              ) : null}
              {onSkip && inQueue ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11"
                  onClick={onSkip}
                  disabled={busy !== null}
                >
                  تخطي الآن
                </Button>
              ) : null}
              {booking.status !== 'cancelled' && booking.status !== 'expired' ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11 text-destructive"
                  onClick={() => setCancelOpen(true)}
                  disabled={busy !== null}
                  aria-label={`إلغاء الحجز ${booking.reference}`}
                >
                  <Icon name="cancel" size={14} />
                  إلغاء الحجز
                </Button>
              ) : null}
            </footer>
          ) : null}
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={cancelOpen}
        title="إلغاء الحجز؟"
        message={
          <>
            <p>
              راح يتم إلغاء حجز <strong>{booking.guestName}</strong> في{' '}
              <strong>{booking.apartmentName}</strong> ({booking.reference}).
            </p>
            <p className="confirm-note">تُحرَّر ليالي الشقة بعد الإلغاء ويمكن الحجز فيها من جديد.</p>
          </>
        }
        confirmLabel="إلغاء الحجز"
        cancelLabel="تراجع"
        tone="danger"
        busy={busy === 'cancel'}
        error={cancelError}
        onConfirm={() => void handleCancel()}
        onClose={() => {
          if (!busy) {
            setCancelOpen(false);
            setCancelError('');
          }
        }}
      />
    </>
  );
}

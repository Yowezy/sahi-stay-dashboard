import type { BookingStatus } from '../data/types';
import type { BookingStatusTone } from '../shared/bookingStatusPresentation';
import { BOOKING_STATUS_LABELS } from '../shared/labels';
import { Icon, type IconName } from './Icon';
import { Badge } from './ui/badge';
import { cn } from '@/lib/utils';

const STATUS_CLASS: Record<BookingStatusTone, string> = {
  confirmed: 'status-confirmed border-emerald-200 bg-emerald-50 text-emerald-800',
  awaiting: 'status-awaiting border-amber-200 bg-amber-50 text-amber-900',
  cancelled: 'status-cancelled border-red-200 bg-red-50 text-red-800',
  expired: 'status-expired border-stone-200 bg-stone-50 text-stone-700',
};

const STATUS_ICON: Record<BookingStatusTone, IconName> = {
  confirmed: 'confirm',
  awaiting: 'clock',
  cancelled: 'cancel',
  expired: 'clock',
};

export function StatusBadge({
  status,
  label,
  tone,
}: {
  status: BookingStatus;
  label?: string;
  tone?: BookingStatusTone;
}) {
  const resolvedTone = tone ?? (status === 'awaiting-payment' ? 'awaiting' : status);
  return (
    <Badge
      variant="outline"
      className={cn(
        'status-badge h-auto px-2 py-0.5 text-[10px] leading-4 [&>svg]:size-3.5!',
        STATUS_CLASS[resolvedTone],
      )}
    >
      <Icon name={STATUS_ICON[resolvedTone]} size={14} className="size-3.5" />
      {label ?? BOOKING_STATUS_LABELS[status]}
    </Badge>
  );
}

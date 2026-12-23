import type { BookingStatus } from '../data/types';
import { BOOKING_STATUS_LABELS } from '../shared/labels';
import { Icon, type IconName } from './Icon';
import { Badge } from './ui/badge';
import { cn } from '@/lib/utils';

const STATUS_CLASS: Record<BookingStatus, string> = {
  confirmed: 'status-confirmed border-emerald-200 bg-emerald-50 text-emerald-800',
  'awaiting-payment': 'status-awaiting border-amber-200 bg-amber-50 text-amber-900',
  cancelled: 'status-cancelled border-red-200 bg-red-50 text-red-800',
  expired: 'status-expired border-stone-200 bg-stone-50 text-stone-700',
};

const STATUS_ICON: Record<BookingStatus, IconName> = {
  confirmed: 'confirm',
  'awaiting-payment': 'clock',
  cancelled: 'cancel',
  expired: 'clock',
};

export function StatusBadge({ status }: { status: BookingStatus }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        'status-badge h-auto px-2 py-0.5 text-[10px] leading-4 [&>svg]:size-3.5!',
        STATUS_CLASS[status],
      )}
    >
      <Icon name={STATUS_ICON[status]} size={14} className="size-3.5" />
      {BOOKING_STATUS_LABELS[status]}
    </Badge>
  );
}

import type {
  BookingSource,
  BookingStatus,
  SubscriptionStatus,
  WhatsAppConnectionStatus,
} from '../data/types';

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  'awaiting-payment': 'بانتظار الدفع',
  confirmed: 'مؤكد',
  cancelled: 'ملغي',
};

export const BOOKING_STATUS_ORDER: BookingStatus[] = [
  'awaiting-payment',
  'confirmed',
  'cancelled',
];

export const BOOKING_SOURCE_LABELS: Record<BookingSource, string> = {
  whatsapp: 'واتساب',
  manual: 'يدوي',
};

export const WHATSAPP_STATUS_LABELS: Record<WhatsAppConnectionStatus, string> = {
  connected: 'متصل',
  connecting: 'قيد الربط',
  pending: 'قيد الربط',
  disconnected: 'غير متصل',
};

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  active: 'نشطة',
  trial: 'تجريبية',
  past_due: 'متأخر السداد',
  cancelled: 'ملغاة',
};

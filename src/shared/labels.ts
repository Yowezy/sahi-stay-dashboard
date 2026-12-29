import type {
  BookingSource,
  BookingStatus,
  ConfirmationDelivery,
  PaymentStatus,
  SubscriptionStatus,
  WhatsAppConnectionStatus,
} from '../data/types';

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  'awaiting-payment': 'بانتظار الدفع',
  confirmed: 'مؤكد',
  cancelled: 'ملغي',
  expired: 'منتهي',
};

export const BOOKING_STATUS_ORDER: BookingStatus[] = [
  'awaiting-payment',
  'confirmed',
  'cancelled',
  'expired',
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
  unknown: 'حالة غير معروفة',
};

export const WHATSAPP_PHONE_MISMATCH_MESSAGE =
  'رقم الربط مختلف عن رقم المنشأة المسجل. استخدم رقم المنشأة نفسه أو حدّثه عبر رمز الاقتران.';
export const WHATSAPP_NO_LINK_CHANNEL_MESSAGE =
  'جلسة الربط مرتبطة بحساب آخر حاليًا. لا يمكن ربط أكثر من حساب بنفس الجلسة.';

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  unpaid: 'غير مدفوع',
  claimed: 'بانتظار مراجعة الدفع',
  paid: 'مدفوع',
};

export const CONFIRMATION_DELIVERY_LABELS: Record<ConfirmationDelivery, string> = {
  sent: 'تم إرسال التأكيد',
  pending: 'التأكيد قيد الإرسال',
  failed: 'فشل إرسال التأكيد',
  not_sent: 'لم يُرسل التأكيد',
};

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  active: 'نشطة',
  trial: 'تجريبية',
  past_due: 'متأخر السداد',
  cancelled: 'ملغاة',
};

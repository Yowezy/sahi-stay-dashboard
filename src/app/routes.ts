import type { IconName } from '../components/Icon';
import type { RepositoryCapabilities } from '../data/types';

export type RouteId =
  | 'today'
  | 'confirmation'
  | 'bookings'
  | 'calendar'
  | 'apartments'
  | 'coordinators'
  | 'bot-messages'
  | 'connect-whatsapp'
  | 'settings'
  | 'account'
  | 'more';

export interface RouteDefinition {
  id: RouteId;
  path: string;
  label: string;
  description: string;
  icon: IconName;
}

export const ROUTES: RouteDefinition[] = [
  {
    id: 'today',
    path: '/today',
    label: 'اليوم',
    description: 'وصول اليوم ومغادرته والمقيمون الآن والحجوزات بانتظار الدفع.',
    icon: 'today',
  },
  {
    id: 'confirmation',
    path: '/confirmation',
    label: 'بانتظار التأكيد',
    description: 'مراجعة إثباتات الدفع الواصلة وتأكيد الحجز أو رفض الإثبات.',
    icon: 'proof',
  },
  {
    id: 'bookings',
    path: '/bookings',
    label: 'الحجوزات',
    description: 'كل الحجوزات مع البحث والفلترة وتأكيد الدفع والإلغاء والحجز اليدوي.',
    icon: 'bookings',
  },
  {
    id: 'calendar',
    path: '/calendar',
    label: 'التقويم',
    description: 'إشغال الشقق مقابل التواريخ لأربعة عشر يومًا.',
    icon: 'calendar',
  },
  {
    id: 'apartments',
    path: '/apartments',
    label: 'الشقق',
    description: 'بيانات الشقق ومواقعها وأسعار الليلة وتقويم الإتاحة.',
    icon: 'apartments',
  },
  {
    id: 'coordinators',
    path: '/coordinators',
    label: 'المنسقون',
    description: 'بيانات المنسقين والشقق المسندة إليهم.',
    icon: 'coordinators',
  },
  {
    id: 'bot-messages',
    path: '/bot-messages',
    label: 'رسائل البوت',
    description: 'نصوص ردود البوت الأساسية ومتغيراتها ومعاينتها.',
    icon: 'bot',
  },
  {
    id: 'connect-whatsapp',
    path: '/connect-whatsapp',
    label: 'ربط واتساب',
    description: 'رمز QR وتعليمات الربط وحالة الاتصال المباشرة.',
    icon: 'whatsapp',
  },
  {
    id: 'settings',
    path: '/settings',
    label: 'الإعدادات',
    description: 'بيانات المنشأة والموقع وأوقات الدخول والخروج وتعليمات الدفع.',
    icon: 'settings',
  },
  {
    id: 'account',
    path: '/account',
    label: 'الحساب',
    description: 'بيانات الحساب والاشتراك.',
    icon: 'account',
  },
  {
    id: 'more',
    path: '/more',
    label: 'المزيد',
    description: 'الشقق والفريق وربط واتساب ورسائل البوت والإعدادات والحساب.',
    icon: 'more',
  },
];

const OWNER_ONLY_ROUTE_CAPABILITIES: Partial<Record<RouteId, keyof RepositoryCapabilities>> = {
  confirmation: 'updateBookingStatus',
  'connect-whatsapp': 'manageWhatsAppLinking',
  'bot-messages': 'editSettings',
  settings: 'editSettings',
};

export function canAccessRoute(
  routeId: RouteId,
  capabilities: RepositoryCapabilities,
): boolean {
  const capability = OWNER_ONLY_ROUTE_CAPABILITIES[routeId];
  return !capability || capabilities[capability];
}

export function findRoute(
  path: string,
  capabilities?: RepositoryCapabilities,
): RouteDefinition {
  const pathname = path.split('?')[0];
  // Owner-alert deep link: /bookings/<bookingId> opens that booking.
  const normalized = pathname.startsWith('/bookings/') ? '/bookings' : pathname;
  return (
    ROUTES.find(
      (route) =>
        route.path === normalized && (!capabilities || canAccessRoute(route.id, capabilities)),
    ) ?? ROUTES[0]
  );
}

export function bookingIdFromPath(path: string): string | null {
  const pathname = path.split('?')[0];
  if (!pathname.startsWith('/bookings/')) return null;
  const id = pathname.slice('/bookings/'.length);
  if (!id || id.includes('/')) return null;
  try {
    return decodeURIComponent(id);
  } catch {
    return null;
  }
}

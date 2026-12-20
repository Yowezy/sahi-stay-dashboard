import type { IconName } from '../components/Icon';

export type RouteId =
  | 'today'
  | 'bookings'
  | 'apartments'
  | 'coordinators'
  | 'bot-messages'
  | 'connect-whatsapp'
  | 'settings'
  | 'account';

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
    id: 'bookings',
    path: '/bookings',
    label: 'الحجوزات',
    description: 'كل الحجوزات مع البحث والفلترة وتأكيد الدفع والإلغاء والحجز اليدوي.',
    icon: 'bookings',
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
    description: 'بيانات الحساب والباقة التأسيسية.',
    icon: 'account',
  },
];

export function findRoute(path: string): RouteDefinition {
  return ROUTES.find((route) => route.path === path) ?? ROUTES[0];
}

import type { RepositoryCapabilities } from '../data/types';
import { canAccessRoute, type RouteId } from './routes';

export interface NavGroup {
  title: string;
  ids: RouteId[];
}

export const DESKTOP_NAV_GROUPS: NavGroup[] = [
  { title: 'العمل اليومي', ids: ['today', 'confirmation', 'bookings', 'calendar'] },
  { title: 'إدارة المنشأة', ids: ['apartments', 'coordinators'] },
  { title: 'التواصل والأتمتة', ids: ['connect-whatsapp', 'bot-messages'] },
  { title: 'المنشأة والحساب', ids: ['members', 'settings', 'account', 'sessions'] },
];

export function desktopNavGroups(capabilities: RepositoryCapabilities): NavGroup[] {
  return DESKTOP_NAV_GROUPS.map((group) => ({
    ...group,
    ids: group.ids.filter((id) => canAccessRoute(id, capabilities)),
  })).filter((group) => group.ids.length > 0);
}

export function mobileNavIds(capabilities: RepositoryCapabilities): RouteId[] {
  const owner: RouteId[] = ['today', 'confirmation', 'bookings', 'calendar', 'more'];
  const reception: RouteId[] = ['today', 'bookings', 'calendar', 'apartments', 'more'];
  const ids = capabilities.updateBookingStatus ? owner : reception;
  return ids.filter((id) => canAccessRoute(id, capabilities));
}

export function moreNavIds(capabilities: RepositoryCapabilities): RouteId[] {
  const inBar = new Set(mobileNavIds(capabilities));
  const all: RouteId[] = [
    'apartments',
    'coordinators',
    'connect-whatsapp',
    'bot-messages',
    'members',
    'settings',
    'account',
    'sessions',
  ];
  return all.filter((id) => !inBar.has(id) && canAccessRoute(id, capabilities));
}

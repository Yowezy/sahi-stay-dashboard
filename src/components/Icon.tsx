import type { CSSProperties } from 'react';
import {
  RiAddLine,
  RiAlarmLine,
  RiAccountCircleLine,
  RiArrowLeftLine,
  RiCalendarCheckLine,
  RiCalendarLine,
  RiChat1Line,
  RiCheckDoubleLine,
  RiCheckboxCircleLine,
  RiCheckLine,
  RiCloseCircleLine,
  RiCloseLine,
  RiDeleteBinLine,
  RiEditLine,
  RiErrorWarningLine,
  RiExternalLinkLine,
  RiFileImageLine,
  RiFileList3Line,
  RiGoogleLine,
  RiGroupLine,
  RiHotelBedLine,
  RiMapPinLine,
  RiMenuLine,
  RiMoreLine,
  RiPhoneLine,
  RiMailLine,
  RiMessage2Line,
  RiMoneyDollarCircleLine,
  RiQrCodeLine,
  RiRefreshLine,
  RiSearchLine,
  RiSettings3Line,
  RiTimeLine,
  RiUserLine,
  RiVipCrownLine,
  RiWhatsappLine,
  type RemixiconComponentType,
} from '@remixicon/react';

export type IconName =
  | 'today'
  | 'bookings'
  | 'apartments'
  | 'coordinators'
  | 'whatsapp'
  | 'settings'
  | 'account'
  | 'menu'
  | 'close'
  | 'plus'
  | 'check'
  | 'search'
  | 'trash'
  | 'edit'
  | 'clock'
  | 'pin'
  | 'phone'
  | 'chat'
  | 'external'
  | 'warning'
  | 'calendar'
  | 'bot'
  | 'guest'
  | 'confirm'
  | 'cancel'
  | 'proof'
  | 'money'
  | 'qr'
  | 'refresh'
  | 'more'
  | 'google'
  | 'mail';

interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
  style?: CSSProperties;
}

const ICONS: Record<IconName, RemixiconComponentType> = {
  today: RiCalendarCheckLine,
  bookings: RiFileList3Line,
  apartments: RiHotelBedLine,
  coordinators: RiGroupLine,
  whatsapp: RiWhatsappLine,
  settings: RiSettings3Line,
  account: RiVipCrownLine,
  menu: RiMenuLine,
  close: RiCloseLine,
  plus: RiAddLine,
  check: RiCheckLine,
  search: RiSearchLine,
  trash: RiDeleteBinLine,
  edit: RiEditLine,
  clock: RiTimeLine,
  pin: RiMapPinLine,
  phone: RiPhoneLine,
  chat: RiChat1Line,
  external: RiExternalLinkLine,
  warning: RiErrorWarningLine,
  calendar: RiCalendarLine,
  bot: RiMessage2Line,
  guest: RiUserLine,
  confirm: RiCheckboxCircleLine,
  cancel: RiCloseCircleLine,
  proof: RiFileImageLine,
  money: RiMoneyDollarCircleLine,
  qr: RiQrCodeLine,
  refresh: RiRefreshLine,
  more: RiMoreLine,
  google: RiGoogleLine,
  mail: RiMailLine,
};

export const ARROW_LEFT_ICON = RiArrowLeftLine;
export const ALARM_ICON = RiAlarmLine;
export const ACCOUNT_ICON = RiAccountCircleLine;
export const CHECK_DOUBLE_ICON = RiCheckDoubleLine;
export const REFRESH_ICON = RiRefreshLine;

export function Icon({ name, size = 20, className, style }: IconProps) {
  const Component = ICONS[name];
  return (
    <Component
      size={size}
      className={className}
      style={style}
      aria-hidden="true"
      focusable="false"
    />
  );
}

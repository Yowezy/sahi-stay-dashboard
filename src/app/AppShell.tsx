import type { ReactNode } from 'react';
import { DemoBadge } from '../components/DemoBadge';
import { Icon } from '../components/Icon';
import { Badge } from '../components/ui/badge';
import { OrganizationSwitcher } from '../modules/auth/OrganizationSwitcher';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Separator } from '../components/ui/separator';
import { confirmationCount } from '../modules/bookings/confirmationQueue';
import { formatDateAr, formatNumber } from '../shared/format';
import { todayRiyadh } from '../data/time';
import { useAuthOptional } from './AuthProvider';
import { useData } from './DataProvider';
import { desktopNavGroups, mobileNavIds } from './navigation';
import type { RouteDefinition } from './routes';
import { ROUTES } from './routes';
import { useRepoQuery } from './useRepoQuery';
import { cn } from '@/lib/utils';

interface AppShellProps { route: RouteDefinition; children: ReactNode; }

export function AppShell({ route, children }: AppShellProps) {
  const { repositories } = useData();
  const auth = useAuthOptional();
  const isLocal = repositories.source === 'local';
  const canConfirm = repositories.capabilities.updateBookingStatus;
  const { data } = useRepoQuery(
    () => Promise.all([
      repositories.settings.get(),
      canConfirm ? repositories.bookings.list() : Promise.resolve(null),
    ]).then(([settings, bookings]) => ({ settings, bookings })),
    [canConfirm],
  );
  const stayName = data?.settings.stayName ?? 'جاري التحميل…';
  const whatsappStatus = data?.settings.whatsappStatus ?? null;
  const pendingCount = canConfirm && data?.bookings ? confirmationCount(data.bookings) : null;
  const navGroups = desktopNavGroups(repositories.capabilities);
  const mobileIds = mobileNavIds(repositories.capabilities);
  const mobileActiveId = mobileIds.includes(route.id) ? route.id : 'more';
  const whatsappLabel = whatsappStatus === 'connected' ? 'واتساب متصل'
    : whatsappStatus === 'disconnected' ? 'واتساب غير متصل'
    : whatsappStatus === 'connecting' || whatsappStatus === 'pending' ? 'واتساب بانتظار الربط'
    : 'حالة واتساب غير معروفة';
  const labelFor = (id: string, label: string) =>
    id === 'confirmation' && pendingCount !== null && pendingCount > 0
      ? `${label}، ${formatNumber(pendingCount)} إثبات بانتظار قرارك` : label;
  const badge = pendingCount !== null && pendingCount > 0 ? (
    <Badge className="nav-count-badge ms-auto min-w-5 bg-[var(--brand-lime)] px-1 text-xs font-bold text-primary" aria-hidden="true">{pendingCount > 99 ? '99+' : formatNumber(pendingCount)}</Badge>
  ) : null;

  return (
    <div className="app-shell min-h-dvh bg-background text-foreground">
      <a href="#main-content" className="skip-link sr-only z-[300] bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:start-3"
        onClick={(e) => { e.preventDefault(); const m = document.getElementById('main-content'); m?.focus(); m?.scrollIntoView({ block: 'start' }); }}>تخطَّ إلى المحتوى</a>
      <header className="mobile-topbar sticky top-0 z-40 flex items-center gap-2 border-b bg-background/90 px-4 py-2 backdrop-blur lg:hidden">
        <a href="#/today" className="mobile-brand flex min-h-10 min-w-0 flex-1 items-center" aria-label="صاحي للشقق — لوحة إدارة الشقق">
          <img className="brand-logo h-auto w-[122px]" src="/sahi-logo.svg" alt="صاحي للشقق" width={217} height={77} />
        </a>
        <OrganizationSwitcher idPrefix="mobile" compact />
        {whatsappStatus === 'disconnected' && canConfirm ? <a href="#/connect-whatsapp" className="min-h-11 shrink-0 px-2 text-xs font-semibold text-destructive">واتساب غير متصل</a> : null}
        {isLocal ? <DemoBadge label="تجريبي" /> : null}
      </header>
      <aside id="app-sidebar" className="sidebar fixed inset-y-0 start-0 z-[60] hidden h-dvh w-72 flex-col gap-4 overflow-hidden border-e bg-sidebar p-4 lg:flex" aria-label="القائمة الرئيسية">
        <div className="sidebar-head flex items-center px-1">
          <a href="#/today" className="sidebar-brand flex min-h-10 items-center" aria-label="صاحي للشقق — لوحة إدارة الشقق">
            <img className="brand-logo h-auto w-[170px]" src="/sahi-logo.svg" alt="صاحي للشقق" width={217} height={77} />
          </a>
        </div>
        <Card size="sm" className="stay-block shrink-0 gap-1.5 overflow-visible bg-muted/60 px-3.5 py-3 ring-0">
          <span className="stay-label text-xs font-medium text-muted-foreground">المنشأة الحالية</span>
          <strong className="block w-full break-words text-sm font-semibold leading-6 [overflow-wrap:anywhere]">{stayName}</strong>
          <OrganizationSwitcher idPrefix="sidebar" />
          {isLocal ? <DemoBadge label="بيانات تجريبية" /> : null}
        </Card>
        <nav className="sidebar-nav flex min-h-0 flex-1 flex-col overflow-y-auto" aria-label="أقسام اللوحة">
          {navGroups.map((group) => (
            <div className="nav-group mb-3 flex flex-col gap-1" key={group.title}>
              <span className="nav-group-title px-3 pb-1 text-xs font-semibold text-muted-foreground">{group.title}</span>
              <ul className="nav-list flex flex-col gap-0.5">
                {group.ids.map((id) => {
                  const item = ROUTES.find((c) => c.id === id); if (!item) return null;
                  const active = route.id === item.id;
                  return (<li key={item.id}><a href={`#${item.path}`} aria-current={active ? 'page' : undefined} aria-label={labelFor(item.id, item.label)}
                    className={cn('nav-link flex min-h-10 items-center gap-2.5 px-2.5 text-sm font-medium transition-colors', active ? 'is-active bg-primary text-primary-foreground hover:bg-primary/90' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
                    <span className={cn('nav-icon grid size-7 shrink-0 place-items-center', active ? 'bg-primary-foreground/10 text-[var(--brand-lime)]' : 'bg-muted text-foreground')} aria-hidden="true"><Icon name={item.icon} size={20} /></span>
                    <span className="nav-label truncate">{item.label}</span>
                    {item.id === 'confirmation' ? badge : null}
                  </a></li>);
                })}
              </ul>
            </div>
          ))}
        </nav>
        <Separator />
        <div className="sidebar-foot mt-auto flex flex-col gap-2 pt-1">
          {canConfirm ? (
            <a href="#/connect-whatsapp" className="sidebar-whatsapp flex items-center gap-2 border border-border px-3 py-2.5 text-xs font-medium transition-colors hover:bg-muted">
              <span className={cn('size-2 shrink-0', whatsappStatus === 'connected' ? 'bg-emerald-500' : whatsappStatus === 'disconnected' ? 'bg-destructive' : 'bg-amber-500')} aria-hidden="true" />
              {whatsappLabel}
            </a>) : null}
          {auth ? <Button type="button" variant="outline" size="sm" className="sidebar-logout w-full" onClick={() => { void auth.logout(); }}>تسجيل الخروج</Button> : null}
        </div>
      </aside>
      <div className="main-wrap flex min-h-dvh flex-col lg:ps-72">
        <div className="main-topbar hidden items-center justify-between gap-4 px-10 pt-5 lg:flex">
          <div className="topbar-meta flex flex-wrap items-center justify-end gap-2.5">
            <span className="topbar-date inline-flex items-center gap-1.5 text-xs text-muted-foreground"><Icon name="today" size={16} />{formatDateAr(todayRiyadh())}</span>
            <Badge variant="outline" className="local-chip h-auto bg-background px-2.5 py-1 text-xs font-medium text-muted-foreground">{isLocal ? 'حفظ محلي على هذا الجهاز' : 'متصل بمحرك صاحي للشقق'}</Badge>
          </div>
        </div>
        <main id="main-content" className="main-content mx-auto w-full max-w-[1440px] flex-1 px-4 pb-28 pt-5 outline-none sm:px-6 lg:px-10 lg:pb-16 lg:pt-7" tabIndex={-1}>{children}</main>
      </div>
      <nav className="mobile-bottom-nav" aria-label="التنقل الرئيسي">
        {mobileIds.map((id) => {
          const item = ROUTES.find((c) => c.id === id); if (!item) return null;
          const active = mobileActiveId === item.id;
          return (<a key={item.id} href={`#${item.path}`} className={cn('mobile-bottom-nav-link', active && 'is-active')} aria-current={active ? (route.id === item.id ? 'page' : 'location') : undefined} aria-label={labelFor(item.id, item.label)}>
            <span className="mobile-bottom-nav-icon" aria-hidden="true"><Icon name={item.icon} size={24} />
              {item.id === 'confirmation' && pendingCount !== null && pendingCount > 0 ? <Badge className="mobile-bottom-nav-badge">{pendingCount > 99 ? '99+' : formatNumber(pendingCount)}</Badge> : null}
            </span>
            <span className="mobile-bottom-nav-label">{item.id === 'confirmation' ? 'التأكيد' : item.label}</span>
          </a>);
        })}
      </nav>
    </div>
  );
}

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
import { Sheet, SheetClose, SheetContent, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '../components/ui/sheet';
import { useState } from 'react';
import { desktopNavGroups } from './navigation';
import type { RouteDefinition } from './routes';
import { ROUTES } from './routes';
import { useRepoQuery } from './useRepoQuery';
import { cn } from '@/lib/utils';

interface AppShellProps { route: RouteDefinition; children: ReactNode; /** Persistent notice pinned above every page (e.g. incomplete onboarding). */ notice?: ReactNode; }

export function AppShell({ route, children, notice }: AppShellProps) {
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
  const [menuOpen, setMenuOpen] = useState(false);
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
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button type="button" variant="ghost" size="icon" className="mobile-menu-button size-11 shrink-0" aria-label="فتح القائمة">
              <Icon name="menu" size={24} />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" showCloseButton={false} className="mobile-menu h-dvh max-h-dvh w-full max-w-[min(18rem,85vw)] gap-0 p-0" aria-label="القائمة الرئيسية">
            <SheetHeader className="shrink-0 flex-row items-start justify-between gap-2 border-b px-4 py-4">
              <div className="flex min-w-0 flex-col gap-1.5">
                <SheetTitle>القائمة</SheetTitle>
                <span className="truncate text-sm text-muted-foreground">{stayName}</span>
              </div>
              <SheetClose asChild>
                <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0" aria-label="إغلاق">
                  <Icon name="close" size={24} />
                </Button>
              </SheetClose>
            </SheetHeader>
            <nav className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-3 py-3" aria-label="أقسام اللوحة">
              {navGroups.map((group) => (
                <div className="mb-3 flex flex-col gap-1" key={group.title}>
                  <span className="px-3 pb-1 text-xs font-semibold text-muted-foreground">{group.title}</span>
                  <ul className="flex flex-col gap-0.5">
                    {group.ids.map((id) => {
                      const item = ROUTES.find((c) => c.id === id); if (!item) return null;
                      const active = route.id === item.id;
                      return (<li key={item.id}><SheetClose asChild><a href={`#${item.path}`} aria-current={active ? 'page' : undefined} aria-label={labelFor(item.id, item.label)}
                        className={cn('flex min-h-12 items-center gap-2.5 px-2.5 text-base font-medium transition-colors', active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
                        <span className={cn('grid size-8 shrink-0 place-items-center', active ? 'bg-primary-foreground/10 text-[var(--brand-lime)]' : 'bg-muted text-foreground')} aria-hidden="true"><Icon name={item.icon} size={20} /></span>
                        <span className="truncate">{item.label}</span>
                        {item.id === 'confirmation' ? badge : null}
                      </a></SheetClose></li>);
                    })}
                  </ul>
                </div>
              ))}
            </nav>
            <SheetFooter className="shrink-0 border-t px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {canConfirm ? (
                <SheetClose asChild><a href="#/connect-whatsapp" className="flex min-h-12 items-center gap-2 border border-border px-3 text-sm font-medium">
                  <span className={cn('size-2 shrink-0', whatsappStatus === 'connected' ? 'bg-emerald-500' : whatsappStatus === 'disconnected' ? 'bg-destructive' : 'bg-amber-500')} aria-hidden="true" />
                  {whatsappLabel}
                </a></SheetClose>) : null}
              {auth ? <Button type="button" variant="outline" className="min-h-12 w-full" onClick={() => { setMenuOpen(false); void auth.logout(); }}>تسجيل الخروج</Button> : null}
            </SheetFooter>
          </SheetContent>
        </Sheet>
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
        <main id="main-content" className="main-content mx-auto w-full max-w-[1440px] flex-1 px-4 pb-10 pt-5 outline-none sm:px-6 lg:px-10 lg:pb-16 lg:pt-7" tabIndex={-1}>{notice}{children}</main>
      </div>
    </div>
  );
}

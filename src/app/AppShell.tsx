import { useEffect, useState, type ReactNode } from 'react';
import { DemoBadge } from '../components/DemoBadge';
import { Icon } from '../components/Icon';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { formatDateAr, formatNumber } from '../shared/format';
import { todayRiyadh } from '../data/time';
import { useAuthOptional } from './AuthProvider';
import { useData } from './DataProvider';
import type { RouteDefinition, RouteId } from './routes';
import { canAccessRoute, ROUTES } from './routes';
import { useRepoQuery } from './useRepoQuery';
import { cn } from '@/lib/utils';

interface AppShellProps {
  route: RouteDefinition;
  children: ReactNode;
}

const NAV_GROUPS: Array<{ title: string; ids: RouteId[] }> = [
  { title: 'العمل اليومي', ids: ['today', 'bookings'] },
  { title: 'إدارة المنشأة', ids: ['apartments', 'coordinators'] },
  { title: 'التواصل والأتمتة', ids: ['connect-whatsapp', 'bot-messages'] },
  { title: 'المنشأة والحساب', ids: ['settings', 'account'] },
];

export function AppShell({ route, children }: AppShellProps) {
  const { repositories } = useData();
  const auth = useAuthOptional();
  const isLocal = repositories.source === 'local';
  const [navOpen, setNavOpen] = useState(false);
  const { data } = useRepoQuery(
    () =>
      Promise.all([repositories.settings.get(), repositories.subscription.get()]).then(
        ([settings, subscription]) => ({ settings, subscription }),
      ),
    [],
  );

  useEffect(() => {
    setNavOpen(false);
  }, [route.path]);

  useEffect(() => {
    if (!navOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNavOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [navOpen]);

  const stayName = data?.settings.stayName ?? 'جاري التحميل…';
  const subscription = data?.subscription ?? null;
  const navGroups = NAV_GROUPS.map((group) => ({
    ...group,
    ids: group.ids.filter((id) => canAccessRoute(id, repositories.capabilities)),
  })).filter((group) => group.ids.length > 0);

  function skipToContent() {
    const main = document.getElementById('main-content');
    if (!main) return;
    main.focus();
    main.scrollIntoView({ block: 'start' });
  }

  return (
    <div className="app-shell min-h-dvh bg-background text-foreground">
      <a
        href="#main-content"
        className="skip-link sr-only z-[300] bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:start-3"
        onClick={(event) => {
          event.preventDefault();
          skipToContent();
        }}
      >
        تخطَّ إلى المحتوى
      </a>

      <header className="mobile-topbar sticky top-0 z-40 flex items-center gap-2 border-b bg-background/90 px-4 py-2 backdrop-blur lg:hidden">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="فتح القائمة"
          aria-controls="app-sidebar"
          aria-expanded={navOpen}
          onClick={() => setNavOpen(true)}
        >
          <Icon name="menu" size={20} />
        </Button>
        <a
          href="#/today"
          className="mobile-brand flex min-h-10 min-w-0 flex-1 items-center"
          aria-label="صاحي للشقق — لوحة إدارة الشقق"
        >
          <img
            className="brand-logo h-auto w-[122px]"
            src="/sahi-logo.svg"
            alt="صاحي للشقق"
            width={217}
            height={77}
          />
        </a>
        {isLocal ? <DemoBadge label="تجريبي" /> : null}
      </header>

      {navOpen ? (
        <div
          className="nav-backdrop fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] lg:hidden"
          aria-hidden="true"
          onClick={() => setNavOpen(false)}
        />
      ) : null}

      <aside
        id="app-sidebar"
        className={cn(
          'sidebar fixed inset-y-0 start-0 z-[60] flex h-dvh w-[min(320px,88vw)] flex-col gap-4 overflow-y-auto border-e bg-sidebar p-4 shadow-2xl transition-transform duration-300 ease-out lg:w-72 lg:translate-x-0 lg:shadow-none',
          navOpen ? 'is-open translate-x-0' : 'max-lg:translate-x-full',
        )}
        aria-label="القائمة الرئيسية"
      >
        <div className="sidebar-head flex items-center justify-between gap-2 px-1">
          <a
            href="#/today"
            className="sidebar-brand flex min-h-10 items-center"
            aria-label="صاحي للشقق — لوحة إدارة الشقق"
          >
            <img
              className="brand-logo h-auto w-[170px]"
              src="/sahi-logo.svg"
              alt="صاحي للشقق"
              width={217}
              height={77}
            />
          </a>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="sidebar-close lg:hidden"
            aria-label="إغلاق القائمة"
            onClick={() => setNavOpen(false)}
          >
            <Icon name="close" size={18} />
          </Button>
        </div>

        <Card size="sm" className="stay-block shrink-0 gap-1.5 overflow-visible bg-muted/60 px-3.5 py-3 ring-0">
          <span className="stay-label text-[11px] font-medium text-muted-foreground">
            المنشأة الحالية
          </span>
          <div className="stay-name-row min-w-0">
            <strong className="block w-full break-words text-sm font-semibold leading-6 [overflow-wrap:anywhere]">
              {stayName}
            </strong>
          </div>
          {isLocal ? <DemoBadge label="بيانات تجريبية" /> : null}
        </Card>

        <nav className="sidebar-nav flex flex-col" aria-label="أقسام اللوحة">
          {navGroups.map((group) => (
            <div className="nav-group mb-3 flex flex-col gap-1" key={group.title}>
              <span className="nav-group-title px-3 pb-1 text-[11px] font-semibold text-muted-foreground">
                {group.title}
              </span>
              <ul className="nav-list flex flex-col gap-0.5">
                {group.ids.map((id) => {
                  const item = ROUTES.find((candidate) => candidate.id === id);
                  if (!item) return null;
                  const active = route.id === item.id;
                  return (
                    <li key={item.id}>
                      <a
                        href={`#${item.path}`}
                        className={cn(
                          'nav-link flex min-h-10 items-center gap-2.5 px-2.5 text-sm font-medium transition-colors',
                          active
                            ? 'is-active bg-primary text-primary-foreground hover:bg-primary/90'
                            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                        )}
                        aria-current={active ? 'page' : undefined}
                      >
                        <span
                          className={cn(
                            'nav-icon grid size-7 shrink-0 place-items-center',
                            active
                              ? 'bg-primary-foreground/10 text-[var(--brand-lime)]'
                              : 'bg-muted text-foreground',
                          )}
                          aria-hidden="true"
                        >
                          <Icon name={item.icon} size={17} />
                        </span>
                        <span className="nav-label truncate">{item.label}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="sidebar-foot mt-auto flex flex-col gap-2 pt-1">
          <a
            href="#/account"
            className="plan-card relative flex flex-col gap-1.5 overflow-hidden bg-primary p-4 text-primary-foreground transition-transform hover:-translate-y-0.5"
            aria-label="عرض تفاصيل الحساب"
          >
            <span className="plan-label flex items-center gap-1.5 text-[11px] font-medium text-primary-foreground/75">
              <span className="plan-dot size-2 shrink-0 bg-[var(--brand-lime)]" aria-hidden="true" />
              {subscription?.planName ?? 'اشتراك Stay'}
            </span>
            <span className="plan-price flex items-baseline gap-1.5">
              {subscription?.monthlyPriceSar !== null &&
              subscription?.monthlyPriceSar !== undefined ? (
                <>
                  <strong className="font-heading text-3xl font-bold leading-none text-[var(--brand-lime)]">
                    {formatNumber(subscription.monthlyPriceSar)}
                  </strong>
                  <span className="text-[11px] text-primary-foreground/80">ر.س / شهرياً</span>
                </>
              ) : (
                <strong className="font-heading text-lg font-bold leading-tight text-[var(--brand-lime)]">
                  السعر غير محدد
                </strong>
              )}
            </span>
            <span className="plan-note text-[11px] leading-5 text-primary-foreground/65">
              {subscription?.lockedMonths !== null &&
              subscription?.lockedMonths !== undefined
                ? `مثبتة ${formatNumber(subscription.lockedMonths)} شهراً`
                : 'مدة التثبيت غير محددة'}
            </span>
            <span className="plan-link mt-1 inline-flex items-center gap-1 text-[11px] font-semibold">
              تفاصيل الحساب
              <span aria-hidden="true">←</span>
            </span>
          </a>
          {auth ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="sidebar-logout w-full"
              onClick={() => {
                void auth.logout();
              }}
            >
              تسجيل الخروج
            </Button>
          ) : null}
        </div>
      </aside>

      <div className="main-wrap flex min-h-dvh flex-col lg:ps-72">
        <div className="main-topbar hidden items-center justify-between gap-4 px-10 pt-5 lg:flex">
          <div
            className="breadcrumbs flex items-center gap-2 text-xs text-muted-foreground"
            aria-label="مسار الصفحة"
          >
            <span>لوحة صاحي للشقق</span>
            <span aria-hidden="true" className="crumb-sep opacity-40">
              /
            </span>
            <strong className="font-medium text-foreground">{route.label}</strong>
          </div>
          <div className="topbar-meta flex flex-wrap items-center justify-end gap-2.5">
            <span className="topbar-date inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Icon name="today" size={15} />
              {formatDateAr(todayRiyadh())}
            </span>
            <Badge
              variant="outline"
              className="local-chip h-auto bg-background px-2.5 py-1 text-[10px] font-medium text-muted-foreground"
            >
              {isLocal ? 'حفظ محلي على هذا الجهاز' : 'متصل بمحرك صاحي للشقق'}
            </Badge>
          </div>
        </div>
        <main
          id="main-content"
          className="main-content mx-auto w-full max-w-[1440px] flex-1 px-4 pb-16 pt-5 outline-none sm:px-6 lg:px-10 lg:pt-7"
          tabIndex={-1}
        >
          {children}
        </main>
      </div>
    </div>
  );
}

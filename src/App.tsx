import { lazy, Suspense, useEffect, useState } from 'react';
import { Direction } from 'radix-ui';
import { LoadingState } from './components/EmptyState';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginPage } from './modules/auth/LoginPage';
import { PlatformAdminNotice } from './modules/auth/PlatformAdminNotice';
import { createLocalRepositories, USE_LOCAL_DATA, type Repositories } from './data';
import { AppShell } from './app/AppShell';
import { AuthProvider, useAuth } from './app/AuthProvider';
import { DataProvider } from './app/DataProvider';
import { ToastProvider } from './app/ToastProvider';
import { findRoute, type RouteId } from './app/routes';
import { useHashRoute } from './app/useHashRoute';

const TodayPage = lazy(() =>
  import('./modules/bookings/TodayPage').then((module) => ({ default: module.TodayPage })),
);
const BookingsPage = lazy(() =>
  import('./modules/bookings/BookingsPage').then((module) => ({ default: module.BookingsPage })),
);
const ConfirmationQueuePage = lazy(() =>
  import('./modules/bookings/ConfirmationQueuePage').then((module) => ({
    default: module.ConfirmationQueuePage,
  })),
);
const CalendarPage = lazy(() =>
  import('./modules/calendar/CalendarPage').then((module) => ({ default: module.CalendarPage })),
);
const MorePage = lazy(() =>
  import('./modules/more/MorePage').then((module) => ({ default: module.MorePage })),
);
const ApartmentsPage = lazy(() =>
  import('./modules/apartments/ApartmentsPage').then((module) => ({
    default: module.ApartmentsPage,
  })),
);
const CoordinatorsPage = lazy(() =>
  import('./modules/coordinators/CoordinatorsPage').then((module) => ({
    default: module.CoordinatorsPage,
  })),
);
const BotMessagesPage = lazy(() =>
  import('./modules/bot-messages/BotMessagesPage').then((module) => ({
    default: module.BotMessagesPage,
  })),
);
const ConnectWhatsAppPage = lazy(() =>
  import('./modules/whatsapp/ConnectWhatsAppPage').then((module) => ({
    default: module.ConnectWhatsAppPage,
  })),
);
const SettingsPage = lazy(() =>
  import('./modules/settings/SettingsPage').then((module) => ({
    default: module.SettingsPage,
  })),
);
const AccountPage = lazy(() =>
  import('./modules/account/AccountPage').then((module) => ({
    default: module.AccountPage,
  })),
);

interface AppProps {
  /** Inject a repository set (tests/dev); production uses the engine API with login. */
  repositories?: Repositories;
  /** Initial hash path for deterministic tests without mutating window.location. */
  initialPath?: string;
}

function renderRoute(id: RouteId) {
  switch (id) {
    case 'today':
      return <TodayPage />;
    case 'confirmation':
      return <ConfirmationQueuePage />;
    case 'bookings':
      return <BookingsPage />;
    case 'calendar':
      return <CalendarPage />;
    case 'apartments':
      return <ApartmentsPage />;
    case 'coordinators':
      return <CoordinatorsPage />;
    case 'bot-messages':
      return <BotMessagesPage />;
    case 'connect-whatsapp':
      return <ConnectWhatsAppPage />;
    case 'settings':
      return <SettingsPage />;
    case 'account':
      return <AccountPage />;
    case 'more':
      return <MorePage />;
  }
}

function RouteBoundary({ id }: { id: RouteId }) {
  return (
    <ErrorBoundary resetKey={id}>
    <Suspense
      fallback={
        <div className="route-loading flex min-h-40 items-center justify-center">
          <LoadingState />
        </div>
      }
    >
      {renderRoute(id)}
    </Suspense>
    </ErrorBoundary>
  );
}

function DashboardApp({
  repositories,
  initialPath,
}: {
  repositories: Repositories;
  initialPath?: string;
}) {
  const { path } = useHashRoute('/today', initialPath);
  const route = findRoute(path, repositories.capabilities);

  useEffect(() => {
    document.title = `${route.label} · صاحي للشقق`;
  }, [route.label]);

  return (
    <DataProvider repositories={repositories}>
      <ToastProvider>
        <AppShell route={route}>
          <RouteBoundary id={route.id} />
        </AppShell>
      </ToastProvider>
    </DataProvider>
  );
}

function LocalDevDashboard({ initialPath }: { initialPath?: string }) {
  const [repositories] = useState<Repositories>(() => createLocalRepositories());
  return <DashboardApp repositories={repositories} initialPath={initialPath} />;
}

function AuthenticatedApp({ initialPath }: { initialPath?: string }) {
  const { session, repositories } = useAuth();
  if (!session) return <LoginPage />;
  if (session.role === 'platform_admin') return <PlatformAdminNotice />;
  return <DashboardApp repositories={repositories} initialPath={initialPath} />;
}

export function App({ repositories, initialPath }: AppProps) {
  let content;
  if (repositories) {
    content = <DashboardApp repositories={repositories} initialPath={initialPath} />;
  } else if (USE_LOCAL_DATA) {
    // Local seed data is opt-in only for offline demos (explicit dev flag).
    content = <LocalDevDashboard initialPath={initialPath} />;
  } else {
    content = (
      <AuthProvider>
        <AuthenticatedApp initialPath={initialPath} />
      </AuthProvider>
    );
  }
  return <Direction.Provider dir="rtl">{content}</Direction.Provider>;
}

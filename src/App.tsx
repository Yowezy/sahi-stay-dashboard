import { lazy, Suspense, useEffect, useState } from 'react';
import { Direction } from 'radix-ui';
import { LoadingState } from './components/EmptyState';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthEntry } from './modules/auth/AuthEntry';
import { AuthScreen } from './modules/auth/AuthScreen';
import { CompanyCreationPage } from './modules/auth/CompanyCreationPage';
import { EmailVerificationNotice } from './modules/auth/EmailVerificationNotice';
import { InvitationAcceptancePage } from './modules/auth/InvitationAcceptancePage';
import { OrganizationChooserPage } from './modules/auth/OrganizationChooserPage';
import { PlatformAdminNotice } from './modules/auth/PlatformAdminNotice';
import { createLocalRepositories, USE_LOCAL_DATA, type Repositories } from './data';
import { AppShell } from './app/AppShell';
import { AuthProvider, useAuth } from './app/AuthProvider';
import { DataProvider } from './app/DataProvider';
import { ToastProvider } from './app/ToastProvider';
import { findRoute, invitationIdFromPath, type RouteId } from './app/routes';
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
const MembersPage = lazy(() =>
  import('./modules/members/MembersPage').then((module) => ({
    default: module.MembersPage,
  })),
);
const SettingsPage = lazy(() =>
  import('./modules/settings/SettingsPage').then((module) => ({
    default: module.SettingsPage,
  })),
);
const SessionsPage = lazy(() =>
  import('./modules/sessions/SessionsPage').then((module) => ({
    default: module.SessionsPage,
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
    case 'members':
      return <MembersPage />;
    case 'settings':
      return <SettingsPage />;
    case 'sessions':
      return <SessionsPage />;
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

function AuthLoadingScreen() {
  return (
    <AuthScreen
      title="جاري التحقق من الحساب"
      subtitle="نرتّب جلستك ومنشأتك قبل فتح اللوحة."
    >
      <LoadingState label="جاري التحقق من الحساب…" />
    </AuthScreen>
  );
}

function AuthenticatedApp({ initialPath }: { initialPath?: string }) {
  const auth = useAuth();
  const { path, params } = useHashRoute('/today', initialPath);

  if (auth.loading) return <AuthLoadingScreen />;
  if (!auth.token) return <AuthEntry />;
  if (auth.role === 'platform_admin') return <PlatformAdminNotice />;
  if (!auth.user?.emailVerified) return <EmailVerificationNotice />;

  const invitationId =
    invitationIdFromPath(path) ?? (path === '/invitation' ? params.get('id') : null);
  if (invitationId) return <InvitationAcceptancePage invitationId={invitationId} />;

  if (auth.organizations.length === 0) return <CompanyCreationPage />;
  if (!auth.role || !auth.activeOrganizationId) return <OrganizationChooserPage />;

  return (
    <DashboardApp
      key={auth.activeOrganizationId}
      repositories={auth.repositories}
      initialPath={initialPath}
    />
  );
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

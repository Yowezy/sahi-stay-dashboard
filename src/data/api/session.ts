import type { ApiRole } from './types';

const SESSION_KEY = 'sahi.stay.session.v1';

export interface AuthSession {
  token: string;
  role: ApiRole;
  stayId: string | null;
}

const ROLES: ApiRole[] = ['platform_admin', 'owner', 'reception'];

function isSession(value: unknown): value is AuthSession {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<AuthSession>;
  return (
    typeof candidate.token === 'string' &&
    candidate.token.length > 0 &&
    typeof candidate.role === 'string' &&
    ROLES.includes(candidate.role as ApiRole) &&
    (candidate.stayId === null || typeof candidate.stayId === 'string')
  );
}

/** Token is kept in sessionStorage only, never localStorage. */
export function readSession(storage: Storage = window.sessionStorage): AuthSession | null {
  try {
    const raw = storage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeSession(session: AuthSession, storage: Storage = window.sessionStorage): void {
  try {
    storage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Private mode or blocked storage: the in-memory session still works for this tab.
  }
}

export function clearSession(storage: Storage = window.sessionStorage): void {
  try {
    storage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage access failures.
  }
}

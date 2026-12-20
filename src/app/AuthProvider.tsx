import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ApiClient,
  API_BASE_URL,
  clearSession,
  createApiRepositories,
  readSession,
  writeSession,
  type AuthSession,
  type Repositories,
} from '../data';
import type { ApiLoginResponse } from '../data/api/types';

interface AuthContextValue {
  session: AuthSession | null;
  repositories: Repositories;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const AUTH_STORAGE: Storage | undefined =
  typeof window !== 'undefined' ? window.sessionStorage : undefined;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() =>
    AUTH_STORAGE ? readSession(AUTH_STORAGE) : null,
  );
  const sessionRef = useRef<AuthSession | null>(session);
  sessionRef.current = session;

  const client = useMemo(
    () =>
      new ApiClient({
        baseUrl: API_BASE_URL,
        getToken: () => sessionRef.current?.token ?? null,
        onUnauthorized: () => {
          if (AUTH_STORAGE) clearSession(AUTH_STORAGE);
          sessionRef.current = null;
          setSession(null);
        },
      }),
    [],
  );

  const role = session?.role;
  const repositories = useMemo(
    () => createApiRepositories(client, { role }),
    [client, role],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await client.post<ApiLoginResponse>('/api/login', {
        email: email.trim(),
        password,
      });
      const next: AuthSession = {
        token: result.token,
        role: result.role,
        stayId: result.stayId,
      };
      if (AUTH_STORAGE) writeSession(next, AUTH_STORAGE);
      sessionRef.current = next;
      setSession(next);
    },
    [client],
  );

  const clearLocalSession = useCallback(() => {
    if (AUTH_STORAGE) clearSession(AUTH_STORAGE);
    sessionRef.current = null;
    setSession(null);
  }, []);

  const logout = useCallback(async () => {
    try {
      // Revoke server-side when possible; always clear the local token afterwards.
      if (sessionRef.current?.token) {
        await client.post<{ ok: true }>('/api/logout');
      }
    } catch {
      // Network/401/logout failures still end the local session below.
    } finally {
      clearLocalSession();
    }
  }, [client, clearLocalSession]);

  const value = useMemo<AuthContextValue>(
    () => ({ session, repositories, login, logout }),
    [session, repositories, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

/** Returns null when rendering the dashboard with injected/local repositories. */
export function useAuthOptional(): AuthContextValue | null {
  return useContext(AuthContext);
}

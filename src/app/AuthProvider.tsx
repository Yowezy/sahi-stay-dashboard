import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ApiClient,
  API_BASE_URL,
  ApiError,
  AuthApi,
  clearSession,
  createApiRepositories,
  readSession,
  writeSession,
  type AuthSession,
  type Repositories,
} from '../data';
import { isApiError } from '../data/api/errors';
import type {
  ApiAuthSessionResponse,
  ApiInvitation,
  ApiMember,
  ApiRole,
} from '../data/api/types';
import { toArabicAuthError } from '../modules/auth/authErrors';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  platformAdmin: boolean;
}

export interface AuthOrganization {
  id: string;
  name: string;
  slug: string;
  sector: AuthSector | null;
}

export type AuthSector = 'stay' | 'clinic';

interface AuthState {
  loading: boolean;
  token: string | null;
  user: AuthUser | null;
  organizations: AuthOrganization[];
  clinicOrganizationCount: number;
  activeOrganizationId: string | null;
  role: ApiRole | null;
  stayId: string | null;
  bootError: string;
}

interface ResolvedIdentity {
  token: string;
  user: AuthUser;
  organizations: AuthOrganization[];
  clinicOrganizationCount: number;
  activeOrganizationId: string | null;
  role: ApiRole | null;
}

export interface AuthContextValue {
  loading: boolean;
  token: string | null;
  session: AuthSession | null;
  user: AuthUser | null;
  organizations: AuthOrganization[];
  clinicOrganizationCount: number;
  activeOrganizationId: string | null;
  role: ApiRole | null;
  bootError: string;
  repositories: Repositories;
  loginWithGoogle: () => Promise<string>;
  sendEmailCode: (email: string) => Promise<void>;
  verifyEmailCode: (email: string, otp: string) => Promise<void>;
  logout: () => Promise<void>;
  createCompany: (input: { companyName: string; sector: AuthSector }) => Promise<void>;
  switchOrganization: (organizationId: string) => Promise<void>;
  getInvitation: (invitationId: string) => Promise<ApiInvitation>;
  acceptInvitation: (invitationId: string) => Promise<void>;
  rejectInvitation: (invitationId: string) => Promise<void>;
  listMembers: () => Promise<ApiMember[]>;
  inviteMember: (email: string) => Promise<void>;
  revokeMember: (memberId: string) => Promise<void>;
  revokeMemberSessions: (memberId: string) => Promise<void>;
  revokeOtherSessions: () => Promise<void>;
  revokeAllSessions: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const AUTH_STORAGE: Storage | undefined =
  typeof window !== 'undefined' ? window.sessionStorage : undefined;

const INITIAL_STATE: AuthState = {
  loading: true,
  token: null,
  user: null,
  organizations: [],
  clinicOrganizationCount: 0,
  activeOrganizationId: null,
  role: null,
  stayId: null,
  bootError: '',
};

const LOGGED_OUT_KEY = 'sahi-stay-logged-out';

function persistToken(token: string, role: ApiRole | null, stayId: string | null): void {
  if (!AUTH_STORAGE) return;
  AUTH_STORAGE.removeItem(LOGGED_OUT_KEY);
  // Never invent a role hint: without a resolved role, store the token alone.
  // Every boot re-resolves identity and membership from the engine.
  if (role) {
    writeSession({ token, role, stayId }, AUTH_STORAGE);
  } else {
    AUTH_STORAGE.setItem('sahi-session-token-only', token);
  }
}

export function organizationSector(organization: {
  sector?: unknown;
  metadata?: unknown;
}): AuthSector | null {
  if (organization.sector === 'stay' || organization.sector === 'clinic') {
    return organization.sector;
  }
  let metadata: unknown = organization.metadata;
  if (typeof metadata === 'string') {
    try {
      metadata = JSON.parse(metadata) as unknown;
    } catch {
      return null;
    }
  }
  if (metadata && typeof metadata === 'object') {
    const sector = (metadata as { sector?: unknown }).sector;
    if (sector === 'stay' || sector === 'clinic') return sector;
  }
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(INITIAL_STATE);
  const tokenRef = useRef<string | null>(null);

  const resetLocal = useCallback(() => {
    if (AUTH_STORAGE) clearSession(AUTH_STORAGE);
    tokenRef.current = null;
    setState({ ...INITIAL_STATE, loading: false });
  }, []);

  const client = useMemo(
    () =>
      new ApiClient({
        baseUrl: API_BASE_URL,
        getToken: () => tokenRef.current,
        credentials: 'include',
        onUnauthorized: () => {
          if (AUTH_STORAGE) clearSession(AUTH_STORAGE);
          tokenRef.current = null;
          setState({ ...INITIAL_STATE, loading: false });
        },
      }),
    [],
  );
  const authApi = useMemo(() => new AuthApi(client), [client]);

  const resolveIdentity = useCallback(
    async (
      token: string,
      preloaded?: ApiAuthSessionResponse | null,
    ): Promise<ResolvedIdentity> => {
      const payload = preloaded ?? (await authApi.getSession());
      if (!payload?.session || !payload.user) {
        throw new ApiError(401, 'unauthorized');
      }
      const apiUser = payload.user;
      const user: AuthUser = {
        id: apiUser.id,
        name: apiUser.name ?? '',
        email: apiUser.email,
        emailVerified: apiUser.emailVerified === true,
        platformAdmin: apiUser.platformAdmin === true,
      };
      if (user.platformAdmin) {
        return {
          token,
          user,
          organizations: [],
          clinicOrganizationCount: 0,
          activeOrganizationId: null,
          role: 'platform_admin',
        };
      }
      let organizations: AuthOrganization[] = [];
      let clinicOrganizationCount = 0;
      if (user.emailVerified) {
        const rows = await authApi.listOrganizations();
        const mapped = rows.map((organization) => ({
          id: organization.id,
          name: organization.name,
          slug: organization.slug,
          sector: organizationSector(organization),
        }));
        // Stay dashboard only ever activates Stay organizations. Legacy rows
        // without sector metadata are treated as Stay (pre-sector trial data);
        // clinic organizations are counted for routing copy, never entered.
        clinicOrganizationCount = mapped.filter(
          (organization) => organization.sector === 'clinic',
        ).length;
        organizations = mapped.filter(
          (organization) => organization.sector !== 'clinic',
        );
      }
      let activeOrganizationId =
        typeof payload.session.activeOrganizationId === 'string'
          ? payload.session.activeOrganizationId
          : null;
      if (
        activeOrganizationId &&
        !organizations.some((organization) => organization.id === activeOrganizationId)
      ) {
        activeOrganizationId = null;
      }
      let role: ApiRole | null = null;
      if (user.emailVerified && organizations.length > 0) {
        if (!activeOrganizationId && organizations.length === 1) {
          const only = organizations[0]!;
          const selected = await authApi.setActiveOrganization(only.id);
          activeOrganizationId = selected?.id ?? only.id;
        }
        if (activeOrganizationId) {
          const rolePayload = await authApi.getActiveMemberRole();
          if (rolePayload.role === 'owner' || rolePayload.role === 'reception') {
            role = rolePayload.role;
          }
        }
      }
      return { token, user, organizations, clinicOrganizationCount, activeOrganizationId, role };
    },
    [authApi],
  );

  const commitIdentity = useCallback((identity: ResolvedIdentity) => {
    tokenRef.current = identity.token;
    persistToken(identity.token, identity.role, null);
    setState({
      loading: false,
      token: identity.token,
      user: identity.user,
      organizations: identity.organizations,
      clinicOrganizationCount: identity.clinicOrganizationCount,
      activeOrganizationId: identity.activeOrganizationId,
      role: identity.role,
      stayId: null,
      bootError: '',
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    const stored = AUTH_STORAGE ? readSession(AUTH_STORAGE) : null;
    const tokenOnly = AUTH_STORAGE?.getItem('sahi-session-token-only') ?? null;
    const storedToken = stored?.token ?? tokenOnly;
    if (storedToken) {
      tokenRef.current = storedToken;
      resolveIdentity(storedToken)
        .then((identity) => {
          if (cancelled) return;
          commitIdentity(identity);
        })
        .catch(async (error) => {
          if (cancelled) return;
          if (isApiError(error) && error.status === 401) {
            // Stale bearer must not mask a valid cookie session: drop the
            // bearer and try cookie pickup once before signing out.
            if (AUTH_STORAGE) clearSession(AUTH_STORAGE);
            AUTH_STORAGE?.removeItem('sahi-session-token-only');
            tokenRef.current = null;
            try {
              const payload = await authApi.getSession();
              const sessionToken = payload?.session?.token;
              if (!cancelled && payload?.session && payload.user && sessionToken) {
                tokenRef.current = sessionToken;
                const identity = await resolveIdentity(sessionToken, payload);
                if (!cancelled) commitIdentity(identity);
                return;
              }
            } catch {
              // Fall through to signed-out below.
            }
            if (!cancelled) resetLocal();
            return;
          }
          // Transient failure (network/5xx): keep the stored session so a
          // blip does not log the browser out; surface the error instead.
          if (!cancelled) {
            // Keep the token in storage/ref for retry; state stays signed
            // out so the login screen can show the boot error.
            setState({
              ...INITIAL_STATE,
              loading: false,
              bootError: toArabicAuthError(error),
            });
          }
        });
      return () => {
        cancelled = true;
      };
    }
    if (AUTH_STORAGE?.getItem(LOGGED_OUT_KEY)) {
      // A previous logout could not reach the server; do not resurrect the
      // account from a leftover cookie.
      resetLocal();
      return () => {
        cancelled = true;
      };
    }

    // No local bearer token: pick up a Better Auth cookie session created by the Google callback.
    authApi
      .getSession()
      .then(async (payload) => {
        if (cancelled) return;
        const sessionToken = payload?.session?.token;
        if (!payload?.session || !payload.user || !sessionToken) {
          resetLocal();
          return;
        }
        tokenRef.current = sessionToken;
        const identity = await resolveIdentity(sessionToken, payload);
        if (cancelled) return;
        commitIdentity(identity);
      })
      .catch((error) => {
        if (cancelled) return;
        // Missing session cookies are simply signed out; transient failures
        // surface an error without destroying any stored state.
        if (isApiError(error) && error.status !== 401 && error.status !== 404) {
          setState({
            ...INITIAL_STATE,
            loading: false,
            bootError: toArabicAuthError(error),
          });
          return;
        }
        resetLocal();
      });

    return () => {
      cancelled = true;
    };
  }, [authApi, commitIdentity, resetLocal, resolveIdentity]);

  const refreshIdentity = useCallback(async () => {
    const token = tokenRef.current;
    if (!token) {
      throw new ApiError(401, 'unauthorized');
    }
    const identity = await resolveIdentity(token);
    commitIdentity(identity);
    return identity;
  }, [commitIdentity, resolveIdentity]);

  const loginWithGoogle = useCallback(async () => {
    const callbackURL = `${window.location.origin}${window.location.pathname}${window.location.hash}`;
    const result = await authApi.signInWithGoogle(callbackURL);
    if (!result?.url) {
      throw new ApiError(500, 'invalid_social_response');
    }
    return result.url;
  }, [authApi]);

  const sendEmailCode = useCallback(
    async (email: string) => {
      await authApi.sendEmailCode(email);
    },
    [authApi],
  );

  const verifyEmailCode = useCallback(
    async (email: string, otp: string) => {
      const result = await authApi.verifyEmailCode(email, otp);
      if (!result?.token) {
        throw new ApiError(401, 'unauthorized');
      }
      tokenRef.current = result.token;
      try {
        const identity = await resolveIdentity(result.token);
        commitIdentity(identity);
      } catch (error) {
        tokenRef.current = null;
        throw error;
      }
    },
    [authApi, commitIdentity, resolveIdentity],
  );

  const logout = useCallback(async () => {
    try {
      // Always call the server, even without a bearer token, so a cookie
      // session is revoked too and cannot resurrect the account on boot.
      await client.post<{ ok: true }>('/api/logout');
      AUTH_STORAGE?.removeItem(LOGGED_OUT_KEY);
    } catch {
      // Server unreachable: remember the intent so cookie pickup stays off
      // until the next explicit sign-in.
      AUTH_STORAGE?.setItem(LOGGED_OUT_KEY, '1');
    } finally {
      AUTH_STORAGE?.removeItem('sahi-session-token-only');
      resetLocal();
    }
  }, [client, resetLocal]);

  const createCompany = useCallback(
    async (input: { companyName: string; sector: AuthSector }) => {
      await authApi.createCompany(input);
      try {
        await refreshIdentity();
      } catch {
        // The organization exists; a blind retry would duplicate it.
        throw new ApiError(0, 'company_created_refresh_failed');
      }
    },
    [authApi, refreshIdentity],
  );

  const switchOrganization = useCallback(
    async (organizationId: string) => {
      await authApi.setActiveOrganization(organizationId);
      await refreshIdentity();
    },
    [authApi, refreshIdentity],
  );

  const getInvitation = useCallback(
    (invitationId: string) => authApi.getInvitation(invitationId),
    [authApi],
  );

  const acceptInvitation = useCallback(
    async (invitationId: string) => {
      await authApi.acceptInvitation(invitationId);
      try {
        await refreshIdentity();
      } catch {
        throw new ApiError(0, 'invitation_accepted_refresh_failed');
      }
    },
    [authApi, refreshIdentity],
  );

  const rejectInvitation = useCallback(
    async (invitationId: string) => {
      await authApi.rejectInvitation(invitationId);
    },
    [authApi],
  );

  const listMembers = useCallback(async () => {
    const result = await authApi.listMembers();
    return result.members ?? [];
  }, [authApi]);

  const inviteMember = useCallback(
    async (email: string) => {
      await authApi.inviteReception(email);
    },
    [authApi],
  );

  const revokeMember = useCallback(
    async (memberId: string) => {
      await authApi.revokeReception(memberId);
    },
    [authApi],
  );

  const revokeMemberSessions = useCallback(
    async (memberId: string) => {
      await authApi.revokeMemberSessions(memberId);
    },
    [authApi],
  );

  const revokeOtherSessions = useCallback(async () => {
    await authApi.revokeOtherSessions();
  }, [authApi]);

  const revokeAllSessions = useCallback(async () => {
    await authApi.revokeAllSessions();
    resetLocal();
  }, [authApi, resetLocal]);

  const role = state.role;
  const repositories = useMemo(
    () => createApiRepositories(client, { role: role ?? undefined }),
    [client, role],
  );

  const session = useMemo<AuthSession | null>(
    () =>
      state.token && state.role
        ? { token: state.token, role: state.role, stayId: state.stayId }
        : null,
    [state.token, state.role, state.stayId],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      loading: state.loading,
      token: state.token,
      session,
      user: state.user,
      organizations: state.organizations,
      clinicOrganizationCount: state.clinicOrganizationCount,
      activeOrganizationId: state.activeOrganizationId,
      role: state.role,
      bootError: state.bootError,
      repositories,
      loginWithGoogle,
      sendEmailCode,
      verifyEmailCode,
      logout,
      createCompany,
      switchOrganization,
      getInvitation,
      acceptInvitation,
      rejectInvitation,
      listMembers,
      inviteMember,
      revokeMember,
      revokeMemberSessions,
      revokeOtherSessions,
      revokeAllSessions,
    }),
    [
      state.loading,
      state.token,
      state.user,
      state.organizations,
      state.clinicOrganizationCount,
      state.activeOrganizationId,
      state.role,
      state.bootError,
      session,
      repositories,
      loginWithGoogle,
      sendEmailCode,
      verifyEmailCode,
      logout,
      createCompany,
      switchOrganization,
      getInvitation,
      acceptInvitation,
      rejectInvitation,
      listMembers,
      inviteMember,
      revokeMember,
      revokeMemberSessions,
      revokeOtherSessions,
      revokeAllSessions,
    ],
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

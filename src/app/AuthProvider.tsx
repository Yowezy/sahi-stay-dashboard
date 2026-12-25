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
}

export type AuthSector = 'stay' | 'clinic';

interface AuthState {
  loading: boolean;
  token: string | null;
  user: AuthUser | null;
  organizations: AuthOrganization[];
  activeOrganizationId: string | null;
  role: ApiRole | null;
  stayId: string | null;
  bootError: string;
}

interface ResolvedIdentity {
  token: string;
  user: AuthUser;
  organizations: AuthOrganization[];
  activeOrganizationId: string | null;
  role: ApiRole | null;
}

export interface AuthContextValue {
  loading: boolean;
  token: string | null;
  session: AuthSession | null;
  user: AuthUser | null;
  organizations: AuthOrganization[];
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
  activeOrganizationId: null,
  role: null,
  stayId: null,
  bootError: '',
};

function persistToken(token: string, role: ApiRole | null, stayId: string | null): void {
  if (!AUTH_STORAGE) return;
  // role/stayId are cached hints only; every boot re-resolves identity and membership from the engine.
  writeSession({ token, role: role ?? 'owner', stayId }, AUTH_STORAGE);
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
          activeOrganizationId: null,
          role: 'platform_admin',
        };
      }
      let organizations: AuthOrganization[] = [];
      if (user.emailVerified) {
        const rows = await authApi.listOrganizations();
        organizations = rows.map((organization) => ({
          id: organization.id,
          name: organization.name,
          slug: organization.slug,
        }));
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
      return { token, user, organizations, activeOrganizationId, role };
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
      activeOrganizationId: identity.activeOrganizationId,
      role: identity.role,
      stayId: null,
      bootError: '',
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    const stored = AUTH_STORAGE ? readSession(AUTH_STORAGE) : null;
    if (stored) {
      tokenRef.current = stored.token;
      resolveIdentity(stored.token)
        .then((identity) => {
          if (cancelled) return;
          commitIdentity(identity);
        })
        .catch((error) => {
          if (cancelled) return;
          if (isApiError(error) && error.status === 401) {
            resetLocal();
            return;
          }
          resetLocal();
          if (!cancelled) {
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
        resetLocal();
        // Missing session cookies and unconfigured local mocks are simply signed out.
        if (isApiError(error) && error.status !== 401 && error.status !== 404 && error.status !== 0) {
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
      if (tokenRef.current) {
        await client.post<{ ok: true }>('/api/logout');
      }
    } catch {
      // Logout failures still clear the local session.
    } finally {
      resetLocal();
    }
  }, [client, resetLocal]);

  const createCompany = useCallback(
    async (input: { companyName: string; sector: AuthSector }) => {
      await authApi.createCompany(input);
      await refreshIdentity();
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
      await refreshIdentity();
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
      revokeOtherSessions,
      revokeAllSessions,
    }),
    [
      state.loading,
      state.token,
      state.user,
      state.organizations,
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

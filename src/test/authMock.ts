import { defaultApiHandler, installApiMock, type ApiMockHandle, type MockReply, type MockRequest } from './apiMock';
import { writeSession } from '../data/api/session';
import type {
  ApiAuthUser,
  ApiInvitation,
  ApiMember,
  ApiOrganization,
} from '../data/api/types';

export const TEST_AUTH_TOKEN = 'TEST-ONLY-session-token';

export const TEST_USER_OWNER: ApiAuthUser = {
  id: 'user-owner',
  name: 'مالك تجريبي',
  email: 'owner@example.test',
  emailVerified: true,
  platformAdmin: false,
};

export const TEST_ORG_A: ApiOrganization = {
  id: 'org-a',
  name: 'منشأة الاختبار الأولى',
  slug: 'test-org-a',
  metadata: JSON.stringify({ sector: 'stay' }),
};

export const TEST_ORG_B: ApiOrganization = {
  id: 'org-b',
  name: 'منشأة الاختبار الثانية',
  slug: 'test-org-b',
  metadata: JSON.stringify({ sector: 'stay' }),
};

export const TEST_MEMBERS: ApiMember[] = [
  {
    id: 'member-owner',
    userId: 'user-owner',
    email: 'owner@example.test',
    name: 'مالك تجريبي',
    role: 'owner',
    createdAt: '2026-12-01T08:00:00.000Z',
  },
  {
    id: 'member-reception',
    userId: 'user-reception',
    email: 'reception@example.test',
    name: 'موظف استقبال تجريبي',
    role: 'reception',
    createdAt: '2026-12-02T08:00:00.000Z',
  },
];

export const TEST_INVITATION: ApiInvitation = {
  id: 'inv-1',
  email: 'invited@example.test',
  role: 'reception',
  organizationId: 'org-a',
  inviterId: 'user-owner',
  status: 'pending',
  expiresAt: '2099-01-01T00:00:00.000Z',
  organizationName: 'منشأة الاختبار الأولى',
  organizationSlug: 'test-org-a',
  inviterEmail: 'owner@example.test',
};

export interface AuthMockState {
  token: string;
  user: ApiAuthUser;
  organizations: ApiOrganization[];
  activeOrganizationId: string | null;
  roles: Record<string, string>;
  members: ApiMember[];
  invitations: Record<string, ApiInvitation>;
  sentCodeEmails: string[];
  acceptedInvitationIds: string[];
  rejectedInvitationIds: string[];
  revokedOtherSessions: number;
  revokedAllSessions: number;
}

type Override = MockReply | ((request: MockRequest, state: AuthMockState) => MockReply | undefined);

export interface AuthMockOptions {
  token?: string;
  user?: Partial<ApiAuthUser>;
  organizations?: ApiOrganization[];
  activeOrganizationId?: string | null;
  roles?: Record<string, string>;
  members?: ApiMember[];
  invitation?: ApiInvitation;
  cookieSession?: boolean;
  overrides?: Record<string, Override>;
}

export interface AuthMockResult extends ApiMockHandle {
  state: AuthMockState;
}

function authReplyFor(request: MockRequest, state: AuthMockState): MockReply | undefined {
  const path = request.path.split('?')[0] ?? request.path;
  const key = `${request.method} ${path}`;
  const authed = request.headers.Authorization === `Bearer ${state.token}`;

  if (key === 'GET /api/auth/get-session') {
    if (!authed && request.headers.Authorization) return { body: null };
    if (!authed) return { body: null };
    return {
      body: {
        session: {
          id: 'session-1',
          token: state.token,
          userId: state.user.id,
          expiresAt: '2099-01-01T00:00:00.000Z',
          activeOrganizationId: state.activeOrganizationId,
        },
        user: state.user,
      },
    };
  }

  if (key === 'POST /api/auth/email-otp/send-verification-otp') {
    const body = request.body as { email?: string; type?: string } | undefined;
    if (body?.type !== 'sign-in') {
      return { status: 400, body: { message: 'Invalid type', code: 'INVALID_OTP_TYPE' } };
    }
    state.sentCodeEmails.push(String(body.email ?? ''));
    return { body: { success: true } };
  }

  if (key === 'POST /api/auth/sign-in/email-otp') {
    const body = request.body as { email?: string; otp?: string } | undefined;
    if (!/^\d{6}$/.test(String(body?.otp ?? ''))) {
      return { status: 400, body: { message: 'Invalid OTP', code: 'INVALID_OTP' } };
    }
    if (typeof body?.email === 'string' && body.email.trim()) {
      state.user = { ...state.user, email: body.email.trim().toLowerCase() };
    }
    return { body: { token: state.token, user: state.user } };
  }

  if (key === 'POST /api/auth/sign-in/social') {
    return {
      body: {
        url: 'https://accounts.google.test/o/oauth2/auth?state=TEST-ONLY-state',
        redirect: true,
      },
    };
  }

  const requiresAuth =
    key.startsWith('GET /api/auth/organization') ||
    key.startsWith('POST /api/auth/organization') ||
    key === 'POST /api/auth/company/sign-up' ||
    key === 'GET /api/members' ||
    key.startsWith('POST /api/members/') ||
    key.startsWith('POST /api/auth/revoke');
  if (requiresAuth && !authed) {
    return { status: 401, body: { message: 'Unauthorized', code: 'UNAUTHORIZED' } };
  }

  if (key === 'GET /api/auth/organization/list') {
    return { body: state.organizations };
  }

  if (key === 'POST /api/auth/organization/set-active') {
    const body = request.body as { organizationId?: string } | undefined;
    const organization = state.organizations.find((item) => item.id === body?.organizationId);
    if (!organization) {
      return {
        status: 403,
        body: {
          message: 'User is not a member of the organization',
          code: 'USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION',
        },
      };
    }
    state.activeOrganizationId = organization.id;
    return { body: organization };
  }

  if (key === 'GET /api/auth/organization/get-active-member-role') {
    if (!state.activeOrganizationId) {
      return {
        status: 400,
        body: { message: 'No active organization', code: 'NO_ACTIVE_ORGANIZATION' },
      };
    }
    return { body: { role: state.roles[state.activeOrganizationId] ?? 'owner' } };
  }

  if (key === 'POST /api/auth/company/sign-up') {
    const body = request.body as { companyName?: string; sector?: string } | undefined;
    if (!state.user.emailVerified) {
      return { status: 403, body: { error: 'email_verification_required' } };
    }
    const companyName = String(body?.companyName ?? '').trim();
    if (!companyName || companyName.length > 120) {
      return { status: 400, body: { error: 'invalid_company_name' } };
    }
    if (body?.sector !== 'stay' && body?.sector !== 'clinic') {
      return { status: 400, body: { error: 'invalid_sector' } };
    }
    const organization: ApiOrganization = {
      id: 'org-created',
      name: companyName,
      slug: 'org-created',
      metadata: JSON.stringify({ sector: body.sector }),
    };
    state.organizations = [organization];
    state.activeOrganizationId = organization.id;
    state.roles = { [organization.id]: 'owner' };
    return {
      status: 201,
      body: {
        role: 'owner',
        organizationId: organization.id,
        organization,
        clinicId: 'clinic-created',
        sector: body.sector,
        user: { ...state.user, emailVerified: true },
      },
    };
  }

  if (key === 'GET /api/auth/organization/get-invitation') {
    const url = new URL(`https://mock.test${request.path}`);
    const id = url.searchParams.get('id') ?? '';
    const invitation = state.invitations[id];
    if (!invitation) {
      return {
        status: 400,
        body: { message: 'Invitation not found', code: 'INVITATION_NOT_FOUND' },
      };
    }
    return { body: invitation };
  }

  if (key === 'POST /api/auth/organization/accept-invitation') {
    const body = request.body as { invitationId?: string } | undefined;
    const id = String(body?.invitationId ?? '');
    const invitation = state.invitations[id];
    if (!invitation) {
      return {
        status: 400,
        body: { message: 'Invitation not found', code: 'INVITATION_NOT_FOUND' },
      };
    }
    state.acceptedInvitationIds.push(id);
    delete state.invitations[id];
    if (!state.organizations.some((organization) => organization.id === invitation.organizationId)) {
      state.organizations.push({
        id: invitation.organizationId,
        name: invitation.organizationName,
        slug: invitation.organizationSlug,
      });
    }
    state.roles[invitation.organizationId] = invitation.role;
    state.activeOrganizationId = invitation.organizationId;
    return {
      body: {
        invitation: { ...invitation, status: 'accepted' },
        member: {
          id: 'member-accepted',
          userId: state.user.id,
          organizationId: invitation.organizationId,
          role: invitation.role,
        },
      },
    };
  }

  if (key === 'POST /api/auth/organization/reject-invitation') {
    const body = request.body as { invitationId?: string } | undefined;
    const id = String(body?.invitationId ?? '');
    if (!state.invitations[id]) {
      return {
        status: 400,
        body: { message: 'Invitation not found', code: 'INVITATION_NOT_FOUND' },
      };
    }
    state.rejectedInvitationIds.push(id);
    delete state.invitations[id];
    return {
      body: {
        invitation: { ...TEST_INVITATION, id, status: 'rejected' },
        member: null,
      },
    };
  }

  if (key === 'GET /api/members') {
    if (state.activeOrganizationId && state.roles[state.activeOrganizationId] !== 'owner') {
      return { status: 403, body: { error: 'forbidden' } };
    }
    return { body: { members: state.members } };
  }

  if (key === 'POST /api/members/invite') {
    if (state.activeOrganizationId && state.roles[state.activeOrganizationId] !== 'owner') {
      return { status: 403, body: { error: 'forbidden' } };
    }
    const body = request.body as { email?: string } | undefined;
    const email = String(body?.email ?? '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { status: 400, body: { error: 'invalid_email' } };
    }
    return {
      status: 201,
      body: {
        id: 'invite-created',
        email,
        role: 'reception',
        status: 'pending',
        expiresAt: '2099-01-01T00:00:00.000Z',
      },
    };
  }

  if (key === 'POST /api/members/revoke') {
    if (state.activeOrganizationId && state.roles[state.activeOrganizationId] !== 'owner') {
      return { status: 403, body: { error: 'forbidden' } };
    }
    const body = request.body as { memberId?: string } | undefined;
    const target = state.members.find((member) => member.id === body?.memberId);
    if (!target) return { status: 404, body: { error: 'not_found' } };
    if (target.role === 'owner') return { status: 403, body: { error: 'forbidden' } };
    state.members = state.members.filter((member) => member.id !== target.id);
    return {
      body: {
        ok: true,
        memberId: target.id,
        userId: target.userId,
        organizationId: state.activeOrganizationId,
      },
    };
  }

  if (/^POST \/api\/members\/[^/]+\/revoke-sessions$/.test(key)) {
    if (state.activeOrganizationId && state.roles[state.activeOrganizationId] !== 'owner') {
      return { status: 403, body: { error: 'forbidden' } };
    }
    return { body: { ok: true } };
  }

  if (key === 'POST /api/auth/revoke-other-sessions') {
    state.revokedOtherSessions += 1;
    return { body: { status: true } };
  }

  if (key === 'POST /api/auth/revoke-sessions') {
    state.revokedAllSessions += 1;
    return { body: { status: true } };
  }

  if (key === 'POST /api/logout') {
    return { body: { ok: true } };
  }

  return undefined;
}

export function installAuthApiMock(options: AuthMockOptions = {}): AuthMockResult {
  const organizations = options.organizations ?? [TEST_ORG_A];
  const activeOrganizationId =
    options.activeOrganizationId === undefined
      ? organizations[0]?.id ?? null
      : options.activeOrganizationId;
  const state: AuthMockState = {
    token: options.token ?? TEST_AUTH_TOKEN,
    user: { ...TEST_USER_OWNER, ...options.user },
    organizations,
    activeOrganizationId,
    roles:
      options.roles ??
      (activeOrganizationId
        ? { [activeOrganizationId]: 'owner' }
        : organizations.length > 0
          ? { [organizations[0]!.id]: 'owner' }
          : {}),
    members: options.members ?? TEST_MEMBERS,
    invitations: options.invitation ? { [options.invitation.id]: options.invitation } : {},
    sentCodeEmails: [],
    acceptedInvitationIds: [],
    rejectedInvitationIds: [],
    revokedOtherSessions: 0,
    revokedAllSessions: 0,
  };
  const stayHandler = defaultApiHandler();
  const overrides = options.overrides ?? {};

  const mock = installApiMock((request) => {
    const path = request.path.split('?')[0] ?? request.path;
    const key = `${request.method} ${path}`;
    if (Object.prototype.hasOwnProperty.call(overrides, key)) {
      const override = overrides[key]!;
      const result = typeof override === 'function' ? override(request, state) : override;
      if (result) return result;
    }
    if (
      key === 'GET /api/auth/get-session' &&
      options.cookieSession === true &&
      !request.headers.Authorization
    ) {
      return {
        body: {
          session: {
            id: 'session-1',
            token: state.token,
            userId: state.user.id,
            expiresAt: '2099-01-01T00:00:00.000Z',
            activeOrganizationId: state.activeOrganizationId,
          },
          user: state.user,
        },
      };
    }
    return authReplyFor(request, state) ?? stayHandler(request);
  });

  return { ...mock, state };
}

export function seedAuthSession(
  token = TEST_AUTH_TOKEN,
  role: 'owner' | 'reception' | 'platform_admin' = 'owner',
): void {
  writeSession(
    { token, role, stayId: role === 'platform_admin' ? null : 'stay-1' },
    window.sessionStorage,
  );
}

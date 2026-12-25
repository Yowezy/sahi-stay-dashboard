import type { ApiClient } from './ApiClient';
import type {
  ApiAuthSessionResponse,
  ApiCompanySignupResponse,
  ApiInvitation,
  ApiMember,
  ApiOrganization,
  ApiSessionActionResult,
  ApiSignInEmailOtpResponse,
  ApiSignInSocialResponse,
} from './types';

/**
 * Core Better Auth identity endpoints (see sahi-platform-core docs/IDENTITY.md).
 * Bodies contain only identity inputs; the server derives tenant, organization,
 * and role from the verified session and membership on every request.
 */
export class AuthApi {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  getSession(): Promise<ApiAuthSessionResponse | null> {
    return this.client.get<ApiAuthSessionResponse | null>('/api/auth/get-session');
  }

  signInWithGoogle(callbackURL: string): Promise<ApiSignInSocialResponse> {
    return this.client.post<ApiSignInSocialResponse>('/api/auth/sign-in/social', {
      provider: 'google',
      callbackURL,
      errorCallbackURL: callbackURL,
    });
  }

  sendEmailCode(email: string): Promise<{ success: boolean }> {
    return this.client.post<{ success: boolean }>(
      '/api/auth/email-otp/send-verification-otp',
      { email, type: 'sign-in' },
    );
  }

  verifyEmailCode(email: string, otp: string): Promise<ApiSignInEmailOtpResponse> {
    return this.client.post<ApiSignInEmailOtpResponse>('/api/auth/sign-in/email-otp', {
      email,
      otp,
    });
  }

  listOrganizations(): Promise<ApiOrganization[]> {
    return this.client.get<ApiOrganization[]>('/api/auth/organization/list');
  }

  setActiveOrganization(organizationId: string): Promise<ApiOrganization | null> {
    return this.client.post<ApiOrganization | null>('/api/auth/organization/set-active', {
      organizationId,
    });
  }

  getActiveMemberRole(): Promise<{ role: string }> {
    return this.client.get<{ role: string }>(
      '/api/auth/organization/get-active-member-role',
    );
  }

  createCompany(input: {
    companyName: string;
    sector: 'stay' | 'clinic';
  }): Promise<ApiCompanySignupResponse> {
    return this.client.post<ApiCompanySignupResponse>('/api/auth/company/sign-up', input);
  }

  getInvitation(invitationId: string): Promise<ApiInvitation> {
    return this.client.get<ApiInvitation>(
      `/api/auth/organization/get-invitation?id=${encodeURIComponent(invitationId)}`,
    );
  }

  acceptInvitation(invitationId: string): Promise<unknown> {
    return this.client.post('/api/auth/organization/accept-invitation', { invitationId });
  }

  rejectInvitation(invitationId: string): Promise<unknown> {
    return this.client.post('/api/auth/organization/reject-invitation', { invitationId });
  }

  listMembers(): Promise<{ members: ApiMember[] }> {
    return this.client.get<{ members: ApiMember[] }>('/api/members');
  }

  inviteReception(email: string): Promise<{ id: string }> {
    return this.client.post<{ id: string }>('/api/members/invite', { email });
  }

  revokeReception(memberId: string): Promise<{ ok: boolean }> {
    return this.client.post<{ ok: boolean }>('/api/members/revoke', { memberId });
  }

  revokeMemberSessions(memberId: string): Promise<{ ok: boolean }> {
    return this.client.post<{ ok: boolean }>(
      `/api/members/${encodeURIComponent(memberId)}/revoke-sessions`,
      {},
    );
  }

  revokeOtherSessions(): Promise<ApiSessionActionResult> {
    return this.client.post<ApiSessionActionResult>('/api/auth/revoke-other-sessions', {});
  }

  revokeAllSessions(): Promise<ApiSessionActionResult> {
    return this.client.post<ApiSessionActionResult>('/api/auth/revoke-sessions', {});
  }
}

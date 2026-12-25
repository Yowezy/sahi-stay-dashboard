import { describe, expect, it, vi } from 'vitest';
import { installApiMock } from '../../test/apiMock';
import { ApiClient } from './ApiClient';
import { AuthApi } from './authApi';
import { ApiError } from './errors';

const TOKEN = 'TEST-ONLY-auth-api-token';

function makeApi() {
  const mock = installApiMock(() => ({ body: {} }));
  const client = new ApiClient({
    baseUrl: 'https://engine.example',
    getToken: () => TOKEN,
    credentials: 'include',
  });
  return { mock, api: new AuthApi(client) };
}

describe('AuthApi core contract', () => {
  it('uses the exact Better Auth and identity endpoints and request bodies', async () => {
    const { mock, api } = makeApi();

    await api.getSession();
    await api.signInWithGoogle('https://stay.example/#/today');
    await api.sendEmailCode('user@example.test');
    await api.verifyEmailCode('user@example.test', '000000');
    await api.listOrganizations();
    await api.setActiveOrganization('org-1');
    await api.getActiveMemberRole();
    await api.createCompany({ companyName: 'شركة الاختبار', sector: 'stay' });
    await api.createCompany({ companyName: 'عيادة الاختبار', sector: 'clinic' });
    await api.getInvitation('inv/1');
    await api.acceptInvitation('inv-1');
    await api.rejectInvitation('inv-1');
    await api.listMembers();
    await api.inviteReception('reception@example.test');
    await api.revokeReception('member-1');
    await api.revokeOtherSessions();
    await api.revokeAllSessions();

    expect(
      mock.requests.map((request) => ({
        method: request.method,
        path: request.path,
        body: request.body,
      })),
    ).toEqual([
      { method: 'GET', path: '/api/auth/get-session', body: undefined },
      {
        method: 'POST',
        path: '/api/auth/sign-in/social',
        body: {
          provider: 'google',
          callbackURL: 'https://stay.example/#/today',
          errorCallbackURL: 'https://stay.example/#/today',
        },
      },
      {
        method: 'POST',
        path: '/api/auth/email-otp/send-verification-otp',
        body: { email: 'user@example.test', type: 'sign-in' },
      },
      {
        method: 'POST',
        path: '/api/auth/sign-in/email-otp',
        body: { email: 'user@example.test', otp: '000000' },
      },
      { method: 'GET', path: '/api/auth/organization/list', body: undefined },
      {
        method: 'POST',
        path: '/api/auth/organization/set-active',
        body: { organizationId: 'org-1' },
      },
      {
        method: 'GET',
        path: '/api/auth/organization/get-active-member-role',
        body: undefined,
      },
      {
        method: 'POST',
        path: '/api/auth/company/sign-up',
        body: { companyName: 'شركة الاختبار', sector: 'stay' },
      },
      {
        method: 'POST',
        path: '/api/auth/company/sign-up',
        body: { companyName: 'عيادة الاختبار', sector: 'clinic' },
      },
      {
        method: 'GET',
        path: '/api/auth/organization/get-invitation?id=inv%2F1',
        body: undefined,
      },
      {
        method: 'POST',
        path: '/api/auth/organization/accept-invitation',
        body: { invitationId: 'inv-1' },
      },
      {
        method: 'POST',
        path: '/api/auth/organization/reject-invitation',
        body: { invitationId: 'inv-1' },
      },
      { method: 'GET', path: '/api/members', body: undefined },
      {
        method: 'POST',
        path: '/api/members/invite',
        body: { email: 'reception@example.test' },
      },
      {
        method: 'POST',
        path: '/api/members/revoke',
        body: { memberId: 'member-1' },
      },
      {
        method: 'POST',
        path: '/api/auth/revoke-other-sessions',
        body: {},
      },
      {
        method: 'POST',
        path: '/api/auth/revoke-sessions',
        body: {},
      },
    ]);
    expect(
      mock.requests.every((request) => request.headers.Authorization === `Bearer ${TOKEN}`),
    ).toBe(true);
  });

  it('maps Better Auth error codes and 429 rate limits without leaking secrets', async () => {
    installApiMock(() => ({
      status: 400,
      body: { message: 'Invalid OTP', code: 'INVALID_OTP' },
    }));
    const client = new ApiClient({
      baseUrl: 'https://engine.example',
      getToken: () => TOKEN,
    });
    const api = new AuthApi(client);
    const otpError = await api.verifyEmailCode('user@example.test', '000000').catch((error) => error);
    expect(otpError).toBeInstanceOf(ApiError);
    expect(otpError).toMatchObject({ status: 400, code: 'INVALID_OTP' });
    expect(String(otpError.message)).not.toContain('000000');

    installApiMock(() => ({
      status: 429,
      body: { message: 'Too many requests. Please try again later.' },
    }));
    const throttleError = await api.sendEmailCode('user@example.test').catch((error) => error);
    expect(throttleError).toMatchObject({ status: 429, code: 'too_many_requests' });
  });

  it('sends credentials for Better Auth cookie/session flows', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({}), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }));
    const client = new ApiClient({
      baseUrl: 'https://engine.example',
      getToken: () => null,
      credentials: 'include',
      fetchImpl,
    });
    await client.get('/api/auth/get-session');
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://engine.example/api/auth/get-session',
      expect.objectContaining({ credentials: 'include' }),
    );
  });
});

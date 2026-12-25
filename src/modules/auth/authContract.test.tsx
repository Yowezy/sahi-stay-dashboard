import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { organizationSector } from '../../app/AuthProvider';
import { ApiError } from '../../data/api/errors';
import { installAuthApiMock, seedAuthSession, TEST_ORG_A } from '../../test/authMock';
import { toArabicAuthError } from './authErrors';

afterEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});

describe('organization sector contract', () => {
  it('parses sector from metadata JSON string, object, and field', () => {
    expect(organizationSector({ metadata: JSON.stringify({ sector: 'clinic' }) })).toBe('clinic');
    expect(organizationSector({ metadata: { sector: 'stay' } })).toBe('stay');
    expect(organizationSector({ sector: 'clinic' })).toBe('clinic');
    expect(organizationSector({ metadata: 'not-json' })).toBeNull();
    expect(organizationSector({})).toBeNull();
  });

  it('never enters a clinic organization in the Stay dashboard', async () => {
    installAuthApiMock({
      organizations: [
        {
          id: 'org-clinic',
          name: 'عيادة الاختبار',
          slug: 'test-clinic',
          metadata: JSON.stringify({ sector: 'clinic' }),
        },
      ],
      activeOrganizationId: 'org-clinic',
      roles: { 'org-clinic': 'owner' },
    });
    seedAuthSession();
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'إنشاء المنشأة' })).toBeInTheDocument();
    expect(screen.getByText(/تُدار من لوحة العيادة/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'اليوم', level: 1 })).not.toBeInTheDocument();
  });

  it('activates the Stay organization when the user also has a clinic one', async () => {
    const mock = installAuthApiMock({
      organizations: [
        {
          id: 'org-clinic',
          name: 'عيادة الاختبار',
          slug: 'test-clinic',
          metadata: JSON.stringify({ sector: 'clinic' }),
        },
        TEST_ORG_A,
      ],
      activeOrganizationId: 'org-clinic',
      roles: { 'org-clinic': 'owner', 'org-a': 'owner' },
    });
    seedAuthSession();
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'اليوم', level: 1 })).toBeInTheDocument();
    expect(
      mock.requests.some(
        (request) =>
          request.path === '/api/auth/organization/set-active' &&
          (request.body as { organizationId?: string })?.organizationId === 'org-a',
      ),
    ).toBe(true);
  });
});

describe('real core error mapping', () => {
  it('maps contract error codes to clear Arabic', () => {
    expect(toArabicAuthError(new ApiError(403, 'csrf_origin_mismatch'))).toMatch(/مصدر الطلب/);
    expect(toArabicAuthError(new ApiError(403, 'active_organization_required'))).toMatch(/اختر منشأة/);
    expect(
      toArabicAuthError(new ApiError(403, 'USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION')),
    ).toMatch(/اختر منشأة/);
    expect(toArabicAuthError(new ApiError(400, 'NO_ACTIVE_ORGANIZATION'))).toMatch(/اختر منشأة/);
    expect(toArabicAuthError(new ApiError(0, 'company_created_refresh_failed'))).toMatch(
      /تم إنشاء المنشأة/,
    );
    expect(toArabicAuthError(new ApiError(0, 'invitation_accepted_refresh_failed'))).toMatch(
      /تم قبول الدعوة/,
    );
  });
});

describe('session lifecycle', () => {
  it('keeps the stored session on a transient boot failure', async () => {
    installAuthApiMock({
      overrides: {
        'GET /api/auth/get-session': { status: 500, body: { error: 'internal' } },
      },
    });
    seedAuthSession();
    render(<App />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(window.sessionStorage.getItem('sahi.stay.session.v1')).not.toBeNull();
  });

  it('does not resurrect a cookie session after a failed logout marker', async () => {
    const mock = installAuthApiMock({ cookieSession: true });
    window.sessionStorage.setItem('sahi-stay-logged-out', '1');
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'تسجيل الدخول' })).toBeInTheDocument();
    expect(
      mock.requests.some((request) => request.path === '/api/auth/get-session'),
    ).toBe(false);
  });
});

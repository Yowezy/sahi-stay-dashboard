import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import {
  installAuthApiMock,
  seedAuthSession,
  TEST_AUTH_TOKEN,
  TEST_INVITATION,
  TEST_MEMBERS,
  TEST_ORG_A,
  TEST_ORG_B,
  TEST_USER_OWNER,
} from '../../test/authMock';

afterEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});

async function openEmailCodeScreen() {
  render(<App />);
  await screen.findByRole('heading', { name: 'تسجيل الدخول' });
  fireEvent.click(screen.getByRole('button', { name: 'المتابعة برمز البريد الإلكتروني' }));
  await screen.findByRole('heading', { name: 'الدخول برمز البريد الإلكتروني' });
}

async function sendEmailCode(email = 'owner@example.test') {
  fireEvent.change(screen.getByLabelText(/البريد الإلكتروني/), { target: { value: email } });
  fireEvent.click(screen.getByRole('button', { name: 'إرسال رمز التحقق' }));
  await screen.findByRole('button', { name: /إعادة إرسال الرمز|إعادة الإرسال بعد/ });
}

async function submitFakeCode(code = '000000') {
  fireEvent.change(screen.getByLabelText(/رمز التحقق/), { target: { value: code } });
  fireEvent.click(screen.getByRole('button', { name: 'تحقق ودخول' }));
}

describe('Login screen', () => {
  it('renders Sahi branding with Google and email-code actions and no password signup', async () => {
    const mock = installAuthApiMock({
      overrides: {
        'POST /api/auth/sign-in/social': {
          status: 404,
          body: { message: 'Provider not found', code: 'PROVIDER_NOT_FOUND' },
        },
      },
    });
    const { container } = render(<App />);

    expect(await screen.findByRole('heading', { name: 'تسجيل الدخول' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'صاحي للشقق' })).toHaveAttribute('src', '/sahi-logo.svg');
    expect(screen.getByRole('button', { name: 'المتابعة باستخدام Google' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'المتابعة برمز البريد الإلكتروني' }),
    ).toBeInTheDocument();
    expect(container.querySelector('input[type="password"]')).toBeNull();
    expect(screen.queryByLabelText(/كلمة المرور/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /تسجيل حساب|إنشاء حساب/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'المتابعة باستخدام Google' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Google غير مفعّل/);
    const socialRequest = mock.requests.find((request) => request.path === '/api/auth/sign-in/social');
    expect(socialRequest?.body).toMatchObject({ provider: 'google' });
  });

  it('shows a clear state when Google is cancelled on callback', async () => {
    installAuthApiMock();
    window.history.replaceState(null, '', '/?error=access_denied');
    render(<App />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/إلغاء تسجيل الدخول عبر Google/);
  });

  it('boots a Google cookie session into the dashboard', async () => {
    const mock = installAuthApiMock({ cookieSession: true });
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'اليوم', level: 1 })).toBeInTheDocument();
    expect(window.sessionStorage.getItem('sahi.stay.session.v1')).toContain(TEST_AUTH_TOKEN);
    expect(mock.requests[0]).toMatchObject({ method: 'GET', path: '/api/auth/get-session' });
  });
});

describe('Email code screen', () => {
  it('sends the code with type sign-in, shows cooldown, and has clear wrong and expired states without showing a code', async () => {
    let verifyMode: 'invalid' | 'expired' = 'invalid';
    const mock = installAuthApiMock({
      overrides: {
        'POST /api/auth/sign-in/email-otp': () => {
          if (verifyMode === 'expired') {
            return { status: 400, body: { message: 'OTP expired', code: 'OTP_EXPIRED' } };
          }
          return { status: 400, body: { message: 'Invalid OTP', code: 'INVALID_OTP' } };
        },
      },
    });
    await openEmailCodeScreen();

    fireEvent.click(screen.getByRole('button', { name: 'إرسال رمز التحقق' }));
    expect(await screen.findByText(/أدخل بريداً إلكترونياً صحيحاً/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/البريد الإلكتروني/), {
      target: { value: ' owner@example.test ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'إرسال رمز التحقق' }));

    expect(await screen.findByRole('status')).toHaveTextContent('owner@example.test');
    const sendRequest = mock.requests.find(
      (request) => request.path === '/api/auth/email-otp/send-verification-otp',
    );
    expect(sendRequest?.body).toEqual({ email: 'owner@example.test', type: 'sign-in' });
    const resendButton = screen.getByRole('button', { name: /إعادة الإرسال بعد 60 ثانية/ });
    expect(resendButton).toBeDisabled();

    // The server code is never rendered or stored by the client.
    expect(document.body.textContent).not.toMatch(/\b\d{6}\b/);
    expect(window.sessionStorage.getItem('sahi.stay.session.v1')).toBeNull();

    fireEvent.change(screen.getByLabelText(/رمز التحقق/), { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: 'تحقق ودخول' }));
    expect(await screen.findByText(/أدخل رمز التحقق المكوّن من 6 أرقام/)).toBeInTheDocument();

    await submitFakeCode('000000');
    expect(await screen.findByRole('alert')).toHaveTextContent(/رمز التحقق غير صحيح/);

    verifyMode = 'expired';
    await submitFakeCode('111111');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /انتهت صلاحية رمز التحقق\. اطلب رمزاً جديداً/,
    );
    expect(mock.requests.filter((request) => request.path === '/api/auth/sign-in/email-otp')).toHaveLength(2);
  });

  it('enables resend after the cooldown and requests a fresh email code', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const mock = installAuthApiMock();
    await openEmailCodeScreen();
    await sendEmailCode('owner@example.test');
    expect(screen.getByRole('button', { name: /إعادة الإرسال بعد 60 ثانية/ })).toBeDisabled();

    for (let second = 0; second < 60; second += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1_000);
      });
    }
    const resendButton = screen.getByRole('button', { name: 'إعادة إرسال الرمز' });
    expect(resendButton).toBeEnabled();
    fireEvent.click(resendButton);
    await waitFor(() =>
      expect(
        mock.requests.filter(
          (request) => request.path === '/api/auth/email-otp/send-verification-otp',
        ),
      ).toHaveLength(2),
    );
    expect(
      await screen.findByRole('button', { name: /إعادة الإرسال بعد 60 ثانية/ }),
    ).toBeDisabled();
  });

  it('resets the resend cooldown when the email changes', async () => {
    installAuthApiMock();
    await openEmailCodeScreen();
    await sendEmailCode('owner@example.test');
    expect(screen.getByRole('button', { name: /إعادة الإرسال بعد 60 ثانية/ })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'استخدام بريد آخر' }));
    fireEvent.change(screen.getByLabelText(/البريد الإلكتروني/), {
      target: { value: 'other@example.test' },
    });
    expect(screen.getByRole('button', { name: 'إرسال رمز التحقق' })).toBeEnabled();
  });

  it('shows a clear rate-limited state when email sending is throttled', async () => {
    installAuthApiMock({
      overrides: {
        'POST /api/auth/email-otp/send-verification-otp': {
          status: 429,
          body: { message: 'Too many requests. Please try again later.' },
        },
      },
    });
    await openEmailCodeScreen();
    fireEvent.change(screen.getByLabelText(/البريد الإلكتروني/), {
      target: { value: 'owner@example.test' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'إرسال رمز التحقق' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/طلبات كثيرة خلال وقت قصير/);
    expect(screen.getByRole('button', { name: /إعادة الإرسال بعد 60 ثانية/ })).toBeDisabled();
  });

  it('signs in an existing owner with email code and reaches the dashboard', async () => {
    const mock = installAuthApiMock();
    await openEmailCodeScreen();
    await sendEmailCode(' owner@example.test ');
    await submitFakeCode('424242');

    expect(await screen.findByRole('heading', { name: 'اليوم', level: 1 })).toBeInTheDocument();
    expect(window.sessionStorage.getItem('sahi.stay.session.v1')).toContain(TEST_AUTH_TOKEN);
    const verifyRequest = mock.requests.find(
      (request) => request.path === '/api/auth/sign-in/email-otp',
    );
    expect(verifyRequest?.body).toEqual({ email: 'owner@example.test', otp: '424242' });
    expect(
      mock.requests
        .filter((request) => request.path.startsWith('/api/auth/'))
        .every((request) => !String(request.body ?? '').includes('<script')),
    ).toBe(true);
  });

  it('sends a new verified user with no organization to company creation', async () => {
    const mock = installAuthApiMock({
      organizations: [],
      activeOrganizationId: null,
      roles: {},
      members: [],
    });
    await openEmailCodeScreen();
    await sendEmailCode('new.owner@example.test');
    await submitFakeCode('000000');

    expect(
      await screen.findByRole('heading', { name: 'إنشاء المنشأة' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/new\.owner@example\.test/)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /شقق مفروشة/ })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /عيادة/ })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/اسم المنشأة/), {
      target: { value: 'شقق صاحي التجريبية' },
    });
    fireEvent.click(screen.getByRole('radio', { name: /شقق مفروشة/ }));
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء المنشأة' }));

    expect(await screen.findByRole('heading', { name: 'اليوم', level: 1 })).toBeInTheDocument();
    const signup = mock.requests.find(
      (request) => request.path === '/api/auth/company/sign-up',
    );
    expect(signup?.body).toEqual({ companyName: 'شقق صاحي التجريبية', sector: 'stay' });
    expect(mock.requests.some((request) => request.path.includes('subscription'))).toBe(false);
  });

  it('validates company creation and submits the clinic sector value', async () => {
    const mock = installAuthApiMock({
      organizations: [],
      activeOrganizationId: null,
      roles: {},
      members: [],
    });
    seedAuthSession();
    render(<App />);
    expect(
      await screen.findByRole('heading', { name: 'إنشاء المنشأة' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'إنشاء المنشأة' }));
    expect(await screen.findByText(/اسم المنشأة مطلوب/)).toBeInTheDocument();
    expect(await screen.findByText(/اختر قطاع المنشأة/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/اسم المنشأة/), {
      target: { value: 'عيادة الاختبار' },
    });
    fireEvent.click(screen.getByRole('radio', { name: /عيادة/ }));
    fireEvent.click(screen.getByRole('button', { name: 'إنشاء المنشأة' }));
    // A clinic organization is routed to the clinic dashboard, never entered here.
    expect(await screen.findByText(/تُدار من لوحة العيادة/)).toBeInTheDocument();
    const signup = mock.requests.find(
      (request) => request.path === '/api/auth/company/sign-up',
    );
    expect(signup?.body).toEqual({ companyName: 'عيادة الاختبار', sector: 'clinic' });
  });
});

describe('Invitation acceptance screen', () => {
  const invitation = { ...TEST_INVITATION, email: 'owner@example.test' };

  it('requires sign-in, shows organization and role, and accepts into the reception dashboard', async () => {
    const mock = installAuthApiMock({
      organizations: [],
      activeOrganizationId: null,
      roles: {},
      members: [],
      invitation,
    });
    render(<App initialPath="/invitation/inv-1" />);
    expect(await screen.findByRole('heading', { name: 'تسجيل الدخول' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'المتابعة برمز البريد الإلكتروني' }));
    await screen.findByRole('heading', { name: 'الدخول برمز البريد الإلكتروني' });
    await sendEmailCode('owner@example.test');
    await submitFakeCode('000000');

    expect(await screen.findByText(TEST_ORG_A.name)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'قبول الدعوة' })).toBeInTheDocument();
    expect(screen.getByText('الاستقبال')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'قبول الدعوة' }));
    expect(await screen.findByRole('heading', { name: 'اليوم', level: 1 })).toBeInTheDocument();
    expect(mock.state.acceptedInvitationIds).toEqual(['inv-1']);
    const acceptRequest = mock.requests.find(
      (request) => request.path === '/api/auth/organization/accept-invitation',
    );
    expect(acceptRequest?.body).toEqual({ invitationId: 'inv-1' });

    const nav = screen.getByRole('navigation', { name: 'أقسام اللوحة' });
    expect(within(nav).queryByRole('link', { name: 'الأعضاء' })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'ربط واتساب' })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'الإعدادات' })).not.toBeInTheDocument();
  });

  it('declines an invitation after confirmation and moves on to company creation', async () => {
    const mock = installAuthApiMock({
      organizations: [],
      activeOrganizationId: null,
      roles: {},
      members: [],
      invitation,
    });
    seedAuthSession();
    render(<App initialPath="/invitation/inv-1" />);
    const decline = await screen.findByRole('button', { name: 'رفض الدعوة' });
    expect(screen.getByRole('heading', { name: 'قبول الدعوة' })).toBeInTheDocument();

    fireEvent.click(decline);
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'رفض الدعوة' }));
    expect(
      await screen.findByRole('heading', { name: 'تم رفض الدعوة' }),
    ).toBeInTheDocument();
    expect(mock.state.rejectedInvitationIds).toEqual(['inv-1']);

    fireEvent.click(screen.getByRole('button', { name: 'المتابعة' }));
    expect(
      await screen.findByRole('heading', { name: 'إنشاء المنشأة' }),
    ).toBeInTheDocument();
  });

  it('shows a clear wrong-email state without leaking invitation details', async () => {
    installAuthApiMock({
      organizations: [],
      activeOrganizationId: null,
      roles: {},
      invitation,
      overrides: {
        'GET /api/auth/organization/get-invitation': {
          status: 403,
          body: {
            message: 'You are not the recipient of the invitation',
            code: 'YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION',
          },
        },
      },
    });
    seedAuthSession();
    render(<App initialPath="/invitation/inv-1" />);
    expect(
      await screen.findByRole('heading', { name: 'الدعوة لحساب آخر' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/بريد إلكتروني آخر/);
    expect(screen.queryByText(TEST_ORG_A.name)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'تسجيل الخروج واستخدام حساب آخر' })).toBeInTheDocument();
  });

  it('requires a verified identity before showing invitation acceptance', async () => {
    const mock = installAuthApiMock({
      user: { ...TEST_USER_OWNER, emailVerified: false },
      organizations: [],
      activeOrganizationId: null,
      roles: {},
      invitation,
    });
    seedAuthSession();
    render(<App initialPath="/invitation/inv-1" />);
    expect(
      await screen.findByRole('heading', { name: 'تحقق من بريدك الإلكتروني' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'قبول الدعوة' })).not.toBeInTheDocument();
    expect(
      mock.requests.some((request) => request.path.startsWith('/api/auth/organization/get-invitation')),
    ).toBe(false);
  });

  it('shows a clear expired or revoked invitation state', async () => {
    installAuthApiMock({
      organizations: [],
      activeOrganizationId: null,
      roles: {},
      invitation,
      overrides: {
        'GET /api/auth/organization/get-invitation': {
          status: 400,
          body: { message: 'Invitation not found', code: 'INVITATION_NOT_FOUND' },
        },
      },
    });
    seedAuthSession();
    render(<App initialPath="/invitation/inv-1" />);
    expect(
      await screen.findByRole('heading', { name: 'الدعوة منتهية أو غير صالحة' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/انتهت صلاحية الدعوة/);
    expect(screen.getByRole('alert')).toHaveTextContent(/إلغاؤها/);
  });
});

describe('Members screen', () => {
  it('lets the owner invite reception by email, list roles, and revoke reception access', async () => {
    const mock = installAuthApiMock({
      members: [
        ...TEST_MEMBERS,
        {
          id: 'member-email-name',
          userId: 'user-email-name',
          email: 'email.only@example.test',
          name: 'email.only@example.test',
          role: 'reception',
          createdAt: '2026-12-03T08:00:00.000Z',
        },
      ],
    });
    seedAuthSession();
    render(<App initialPath="/members" />);
    expect(await screen.findByRole('heading', { name: 'الأعضاء', level: 1 })).toBeInTheDocument();

    const list = await screen.findByRole('list', { name: 'أعضاء المنشأة' });
    expect(within(list).getByText('مالك تجريبي')).toBeInTheDocument();
    expect(within(list).getByText('موظف استقبال تجريبي')).toBeInTheDocument();
    expect(within(list).getByText('صاحب المنشأة')).toBeInTheDocument();
    expect(within(list).getAllByText('الاستقبال')).toHaveLength(2);
    expect(within(list).getAllByText('email.only@example.test')).toHaveLength(1);
    expect(within(list).getAllByRole('button', { name: 'إلغاء الوصول' })).toHaveLength(2);

    fireEvent.change(screen.getByLabelText(/بريد موظف الاستقبال/), {
      target: { value: 'new.reception@example.test' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'إرسال الدعوة' }));
    expect(await screen.findByText(/تم إرسال دعوة الاستقبال/)).toBeInTheDocument();
    const inviteRequest = mock.requests.find((request) => request.path === '/api/members/invite');
    expect(inviteRequest?.body).toEqual({ email: 'new.reception@example.test' });

    fireEvent.click(within(list).getAllByRole('button', { name: 'إلغاء الوصول' })[0]);
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'إلغاء الوصول' }));
    await waitFor(() =>
      expect(screen.queryByText('موظف استقبال تجريبي')).not.toBeInTheDocument(),
    );
    const revokeRequest = mock.requests.find((request) => request.path === '/api/members/revoke');
    expect(revokeRequest?.body).toEqual({ memberId: 'member-reception' });
    expect(mock.state.members.map((member) => member.role)).toEqual(['owner', 'reception']);
  });

  it('keeps reception out of member management and direct /members navigation', async () => {
    const mock = installAuthApiMock({
      user: { ...TEST_USER_OWNER, id: 'user-reception', email: 'reception@example.test' },
      organizations: [TEST_ORG_A],
      activeOrganizationId: TEST_ORG_A.id,
      roles: { [TEST_ORG_A.id]: 'reception' },
      members: TEST_MEMBERS,
    });
    seedAuthSession(TEST_AUTH_TOKEN, 'reception');
    render(<App initialPath="/members" />);
    expect(await screen.findByRole('heading', { name: 'اليوم', level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'الأعضاء', level: 1 })).not.toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'أقسام اللوحة' });
    expect(within(nav).queryByRole('link', { name: 'الأعضاء' })).not.toBeInTheDocument();
    expect(mock.requests.some((request) => request.path === '/api/members')).toBe(false);
  });
});

describe('Organization switcher', () => {
  it('appears only for multiple organizations and switches through the server-validated endpoint', async () => {
    const single = installAuthApiMock();
    seedAuthSession();
    const first = render(<App initialPath="/today" />);
    expect(await screen.findByRole('heading', { name: 'اليوم', level: 1 })).toBeInTheDocument();
    expect(screen.queryByLabelText('تبديل المنشأة')).not.toBeInTheDocument();
    expect(single.state.activeOrganizationId).toBe(TEST_ORG_A.id);
    first.unmount();
    window.sessionStorage.clear();
    window.history.replaceState(null, '', '/');

    const multi = installAuthApiMock({
      organizations: [TEST_ORG_A, TEST_ORG_B],
      activeOrganizationId: TEST_ORG_A.id,
      roles: { [TEST_ORG_A.id]: 'owner', [TEST_ORG_B.id]: 'owner' },
    });
    seedAuthSession();
    render(<App initialPath="/today" />);
    expect(await screen.findByRole('heading', { name: 'اليوم', level: 1 })).toBeInTheDocument();
    const switches = screen.getAllByLabelText('تبديل المنشأة');
    expect(switches.length).toBeGreaterThan(0);
    fireEvent.change(switches[0]!, { target: { value: TEST_ORG_B.id } });
    await waitFor(() => expect(multi.state.activeOrganizationId).toBe(TEST_ORG_B.id));
    const switchRequest = multi.requests.find(
      (request) => request.path === '/api/auth/organization/set-active',
    );
    expect(switchRequest?.body).toEqual({ organizationId: TEST_ORG_B.id });
    expect(multi.requests.some((request) => request.path === '/api/auth/organization/set-active')).toBe(true);
  });

  it('shows an Arabic error when switching to a non-member organization is rejected', async () => {
    const mock = installAuthApiMock({
      organizations: [TEST_ORG_A, TEST_ORG_B],
      activeOrganizationId: TEST_ORG_A.id,
      roles: { [TEST_ORG_A.id]: 'owner', [TEST_ORG_B.id]: 'owner' },
      overrides: {
        'POST /api/auth/organization/set-active': {
          status: 403,
          body: {
            message: 'User is not a member of the organization',
            code: 'USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION',
          },
        },
      },
    });
    seedAuthSession();
    render(<App initialPath="/today" />);
    expect(await screen.findByRole('heading', { name: 'اليوم', level: 1 })).toBeInTheDocument();
    const switches = screen.getAllByLabelText('تبديل المنشأة');
    fireEvent.change(switches[0]!, { target: { value: TEST_ORG_B.id } });
    expect(await screen.findByRole('alert')).toHaveTextContent(/اختر منشأة الشقق/);
    expect(mock.state.activeOrganizationId).toBe(TEST_ORG_A.id);
  });
});

describe('Session screen', () => {
  it('shows current session, revokes other sessions, and revokes all sessions back to login', async () => {
    const mock = installAuthApiMock();
    seedAuthSession();
    render(<App initialPath="/sessions" />);
    expect(await screen.findByRole('heading', { name: 'الجلسات', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('owner@example.test')).toBeInTheDocument();
    expect(screen.getByText(TEST_ORG_A.name)).toBeInTheDocument();
    expect(screen.getByText('صاحب المنشأة')).toBeInTheDocument();

    const main = screen.getByRole('main');
    expect(within(main).getByText('الحساب والأمان', { selector: '[data-slot="card-title"]' })).toBeInTheDocument();
    expect(
      within(main).getByRole('button', { name: 'إلغاء الجلسات الأخرى' }),
    ).toHaveAttribute('data-variant', 'ghost');
    fireEvent.click(within(main).getByRole('button', { name: 'إلغاء الجلسات الأخرى' }));
    expect(await screen.findByRole('status')).toHaveTextContent(/تم إلغاء الجلسات الأخرى/);
    expect(mock.state.revokedOtherSessions).toBe(1);
    const revokeOther = mock.requests.find(
      (request) => request.path === '/api/auth/revoke-other-sessions',
    );
    expect(revokeOther?.body).toEqual({});

    fireEvent.click(within(main).getByRole('button', { name: 'إلغاء جميع الجلسات' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'إلغاء جميع الجلسات' }));
    expect(await screen.findByRole('heading', { name: 'تسجيل الدخول' })).toBeInTheDocument();
    expect(mock.state.revokedAllSessions).toBe(1);
    expect(window.sessionStorage.getItem('sahi.stay.session.v1')).toBeNull();
  });

  it('signs out from the session screen and clears the local session', async () => {
    const mock = installAuthApiMock();
    seedAuthSession();
    render(<App initialPath="/sessions" />);
    expect(await screen.findByRole('heading', { name: 'الجلسات', level: 1 })).toBeInTheDocument();
    const main = screen.getByRole('main');
    fireEvent.click(within(main).getByRole('button', { name: 'تسجيل الخروج' }));
    expect(await screen.findByRole('heading', { name: 'تسجيل الدخول' })).toBeInTheDocument();
    expect(mock.requests.some((request) => request.path === '/api/logout')).toBe(true);
    expect(window.sessionStorage.getItem('sahi.stay.session.v1')).toBeNull();
  });
});

describe('Platform admin account routing', () => {
  it('sends a verified platform admin with no organization to company creation', async () => {
    installAuthApiMock({
      user: { ...TEST_USER_OWNER, platformAdmin: true },
      organizations: [],
      activeOrganizationId: null,
    });
    seedAuthSession();
    render(<App />);
    expect(
      await screen.findByRole('heading', { name: 'إنشاء المنشأة' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: /هذا الحساب ليس حساب منشأة/ }),
    ).not.toBeInTheDocument();
  });

  it('lets a platform admin with a stay membership enter the dashboard as owner', async () => {
    installAuthApiMock({
      user: { ...TEST_USER_OWNER, platformAdmin: true },
    });
    seedAuthSession();
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'اليوم' })).toBeInTheDocument();
  });
});

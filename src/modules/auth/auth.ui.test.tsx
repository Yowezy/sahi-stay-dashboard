import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { defaultApiHandler, installApiMock, type MockRequest, type MockReply } from '../../test/apiMock';

function loginHandler(loginReply: MockReply): (request: MockRequest) => MockReply | undefined {
  const base = defaultApiHandler();
  return (request) => {
    if (request.method === 'POST' && request.path === '/api/login') return loginReply;
    if (request.method === 'POST' && request.path === '/api/logout') return { body: { ok: true } };
    return base(request);
  };
}

afterEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

describe('Auth screens', () => {
  it('renders SAHI STAY login branding, validates empty fields and signs in to the dashboard', async () => {
    const mock = installApiMock(
      loginHandler({ body: { token: 'owner-token', role: 'owner', stayId: 'stay-1' } }),
    );
    render(<App />);

    expect(screen.getByRole('heading', { name: 'تسجيل الدخول' })).toBeInTheDocument();
    const logo = screen.getByRole('img', { name: 'صاحي للشقق' });
    expect(logo).toHaveAttribute('src', '/sahi-logo.svg');
    expect(screen.getByText(/لوحة إدارة الشقق/)).toBeInTheDocument();
    expect(screen.getByPlaceholderText('name@sahistay.sa')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'دخول لوحة صاحي للشقق' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'أدخل البريد الإلكتروني وكلمة المرور.',
    );

    fireEvent.change(screen.getByLabelText(/البريد الإلكتروني/), {
      target: { value: ' owner@sahistay.sa ' },
    });
    fireEvent.change(screen.getByLabelText(/كلمة المرور/), {
      target: { value: 'secret-pass' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'دخول لوحة صاحي للشقق' }));

    expect(await screen.findByRole('heading', { name: 'اليوم', level: 1 })).toBeInTheDocument();
    expect(document.title).toBe('اليوم · صاحي للشقق');
    const loginRequest = mock.requests.find((request) => request.path === '/api/login');
    expect(loginRequest?.body).toEqual({ email: 'owner@sahistay.sa', password: 'secret-pass' });
    expect(window.sessionStorage.getItem('sahi.stay.session.v1')).toContain('owner-token');

    // Logout revokes server-side when possible and returns to the login screen.
    const logoutButtons = screen.getAllByRole('button', { name: 'تسجيل الخروج' });
    fireEvent.click(logoutButtons[logoutButtons.length - 1]!);
    expect(await screen.findByRole('heading', { name: 'تسجيل الدخول' })).toBeInTheDocument();
    expect(mock.requests.some((request) => request.path === '/api/logout')).toBe(true);
    expect(window.sessionStorage.getItem('sahi.stay.session.v1')).toBeNull();
  });

  it('shows the Arabic invalid-credentials error', async () => {
    installApiMock(
      loginHandler({ status: 401, body: { error: 'invalid_credentials' } }),
    );
    render(<App />);
    fireEvent.change(screen.getByLabelText(/البريد الإلكتروني/), {
      target: { value: 'owner@sahistay.sa' },
    });
    fireEvent.change(screen.getByLabelText(/كلمة المرور/), {
      target: { value: 'wrong' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'دخول لوحة صاحي للشقق' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'بيانات الدخول غير صحيحة. تأكد من البريد الإلكتروني وكلمة المرور.',
    );
  });

  it('keeps platform admin sessions out of the stay dashboard', async () => {
    installApiMock(loginHandler({ status: 401, body: { error: 'unauthorized' } }));
    window.sessionStorage.setItem(
      'sahi.stay.session.v1',
      JSON.stringify({ token: 'admin-token', role: 'platform_admin', stayId: null }),
    );
    render(<App />);

    expect(
      await screen.findByRole('heading', { name: 'هذا الحساب ليس حساب منشأة' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/لوحة صاحي للشقق/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'اليوم' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'تسجيل الخروج' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'تسجيل الدخول' })).toBeInTheDocument();
    });
  });
});

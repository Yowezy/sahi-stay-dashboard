import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { ApiClient } from '../../data/api/ApiClient';
import { createApiRepositories } from '../../data/api/createApiRepositories';
import { createLocalRepositories, type Repositories } from '../../data';
import { defaultApiHandler, installApiMock } from '../../test/apiMock';
import { MemoryStorage } from '../../test/memoryStorage';
import { FIXED_NOW, FIXED_TODAY, renderApp } from '../../test/renderApp';

function installClipboard() {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  });
  return writeText;
}

afterEach(() => {
  delete (navigator as unknown as { clipboard?: unknown }).clipboard;
});

describe('Connect WhatsApp page', () => {
  it('shows the connected state with post-connection instructions, then supports linking after disconnecting', async () => {
    const { repositories } = renderApp('/connect-whatsapp');
    await screen.findByRole('heading', { name: 'ربط واتساب', level: 1 });

    const badge = await screen.findByTestId('whatsapp-status-badge');
    expect(badge).toHaveTextContent('متصل');
    expect(screen.getByText(/الرقم مرتبط بمحرك صاحي للشقق/)).toBeInTheDocument();
    expect(screen.getByText('+1 (555) 650-6238')).toBeInTheDocument();
    expect(screen.getByText('وقت الاتصال')).toBeInTheDocument();
    expect(screen.getByText(/بتوقيت الرياض/)).toBeInTheDocument();
    const postConnection = screen.getByRole('region', { name: 'تعليمات ما بعد الربط' });
    expect(within(postConnection).getAllByRole('listitem')).toHaveLength(3);
    expect(
      within(postConnection).getByText(/أرسل رسالة تجريبية من رقم ثاني/),
    ).toBeInTheDocument();
    expect(within(postConnection).getByText(/جرّب الحجز/)).toBeInTheDocument();
    expect(within(postConnection).getByText(/تأكد أن الحجز ظهر في لوحة التحكم/)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'تعليمات الربط' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'رمز QR للربط' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إنشاء رمز QR' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إعادة الربط' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'الربط برقم الهاتف' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'محاكاة الانقطاع' }));
    await waitFor(() => expect(badge).toHaveTextContent('غير متصل'));
    expect((await repositories.whatsapp.get()).status).toBe('disconnected');
    expect((await screen.findAllByText('واتساب غير متصل')).length).toBeGreaterThan(0);
    expect(
      screen.queryByRole('region', { name: 'تعليمات ما بعد الربط' }),
    ).not.toBeInTheDocument();

    const instructions = screen.getByRole('region', { name: 'تعليمات الربط' });
    expect(within(instructions).getAllByRole('listitem')).toHaveLength(5);
    expect(within(instructions).getByText(/الأجهزة المرتبطة/)).toBeInTheDocument();
    expect(within(instructions).getByText(/ربط جهاز/)).toBeInTheDocument();
    expect(within(instructions).getByText(/8 خانات/)).toBeInTheDocument();
    expect(within(instructions).getByText(/لا تشارك رمز QR/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'إعادة الربط' }));
    await waitFor(() => expect(badge).toHaveTextContent('قيد الربط'));
    const pendingQr = await repositories.whatsapp.get();
    expect(pendingQr.status).toBe('pending');
    expect(pendingQr.pairingCode).toBeNull();
    expect(pendingQr.qrPayload).toContain('sahi-stay://whatsapp-link?token=');
    const qr = await screen.findByTestId('pairing-qr');
    expect(qr).toHaveAttribute('aria-label', 'رمز QR لربط واتساب');
    expect(qr.querySelectorAll('rect').length).toBeGreaterThan(10);

    fireEvent.click(screen.getByRole('button', { name: 'الربط برقم الهاتف' }));
    const phoneInput = screen.getByLabelText(/رقم الهاتف مع رمز الدولة/);
    fireEvent.change(phoneInput, { target: { value: '+966 50 123 4567' } });
    fireEvent.click(screen.getByRole('button', { name: 'متابعة' }));

    await waitFor(async () => {
      const pending = await repositories.whatsapp.get();
      expect(pending.status).toBe('pending');
      expect(pending.phoneNumber).toBe('+966 50 123 4567');
      expect(pending.pairingCode).toMatch(/^[A-Z0-9]{8}$/);
      expect(pending.qrPayload).toBeNull();
    });
    const pendingCode = await repositories.whatsapp.get();
    const code = await screen.findByTestId('pairing-code');
    expect(code.textContent?.trim()).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(code.textContent?.trim().replace('-', '')).toBe(pendingCode.pairingCode);
    expect(screen.getByRole('button', { name: 'طلب رمز جديد' })).toBeInTheDocument();

    const writeText = installClipboard();
    fireEvent.click(screen.getByRole('button', { name: 'نسخ الرمز' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(pendingCode.pairingCode));

    fireEvent.click(screen.getByRole('button', { name: 'محاكاة الاتصال' }));
    await waitFor(() => expect(badge).toHaveTextContent('متصل'));
    expect((await repositories.whatsapp.get()).status).toBe('connected');
    await waitFor(() => {
      expect(screen.queryByTestId('pairing-qr')).not.toBeInTheDocument();
      expect(screen.queryByTestId('pairing-code')).not.toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'تعليمات الربط' })).not.toBeInTheDocument();
      expect(
        screen.getByRole('region', { name: 'تعليمات ما بعد الربط' }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'رمز QR للربط' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'إنشاء رمز QR' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'طلب رمز جديد' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'إعادة الربط' })).not.toBeInTheDocument();
    });
  });

  it('shows no relink action when connected', async () => {
    const baseHandler = defaultApiHandler({
      whatsapp: {
        status: 'connected',
        phoneNumber: '+1 (555) 650-6238',
        connectedAt: '2026-12-10T08:00:00.000Z',
        pairingCode: null,
        qrPayload: null,
      },
    });
    installApiMock((request) => baseHandler(request));
    const client = new ApiClient({
      baseUrl: 'https://engine.example',
      getToken: () => 'test-token',
    });
    const repositories = createApiRepositories(client, { role: 'owner' });
    render(<App repositories={repositories} initialPath="/connect-whatsapp" />);

    expect(await screen.findByTestId('whatsapp-status-badge')).toHaveTextContent('متصل');
    expect(screen.getByRole('region', { name: 'تعليمات ما بعد الربط' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إعادة الربط' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إنشاء رمز QR' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'رمز QR للربط' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'الربط برقم الهاتف' })).not.toBeInTheDocument();
  });

  it('shows relink and create QR actions when disconnected', async () => {
    const baseHandler = defaultApiHandler({
      whatsapp: {
        status: 'disconnected',
        phoneNumber: '+1 (555) 650-6238',
        connectedAt: null,
        pairingCode: null,
        qrPayload: null,
      },
    });
    installApiMock((request) => baseHandler(request));
    const client = new ApiClient({
      baseUrl: 'https://engine.example',
      getToken: () => 'test-token',
    });
    const repositories = createApiRepositories(client, { role: 'owner' });
    render(<App repositories={repositories} initialPath="/connect-whatsapp" />);

    expect(await screen.findByTestId('whatsapp-status-badge')).toHaveTextContent('غير متصل');
    expect((await screen.findAllByText('واتساب غير متصل')).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'إعادة الربط' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'إنشاء رمز QR' })).toBeEnabled();
    expect(screen.getByRole('region', { name: 'رمز QR للربط' })).toBeInTheDocument();
  });

  it('shows reception no QR, pairing, or relink action', async () => {
    const base = createLocalRepositories({
      storage: new MemoryStorage(),
      today: FIXED_TODAY,
      now: () => FIXED_NOW,
    });
    const repositories: Repositories = {
      ...base,
      capabilities: {
        editApartments: false,
        editCoordinators: false,
        editSettings: false,
        updateBookingStatus: false,
        manageWhatsApp: false,
        manageWhatsAppLinking: false,
        manageMembers: false,
      },
    };
    render(<App repositories={repositories} initialPath="/connect-whatsapp" />);

    await screen.findByRole('heading', { name: 'اليوم', level: 1 });
    expect(screen.queryByRole('heading', { name: 'ربط واتساب', level: 1 })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إنشاء رمز QR' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إعادة الربط' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'رمز QR للربط' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'الربط برقم الهاتف' })).not.toBeInTheDocument();
  });

  it('displays the pairing code returned by POST grouped as XXXX-XXXX until replaced or connected', async () => {
    let currentStatus: 'disconnected' | 'pending' | 'connected' = 'disconnected';
    let currentPairingCode: string | null = null;
    let pairingRequests = 0;
    const baseHandler = defaultApiHandler();
    const mock = installApiMock((request) => {
      if (request.method === 'GET' && request.path === '/api/whatsapp-link/status') {
        return {
          body: {
            status: currentStatus,
            phoneNumber: '+1 (555) 650-6238',
            connectedAt: currentStatus === 'connected' ? '2026-12-10T08:00:00.000Z' : null,
            pairingCode: currentPairingCode,
            qrPayload: null,
          },
        };
      }
      if (request.method === 'POST' && request.path === '/api/whatsapp-link/pairing-code') {
        pairingRequests += 1;
        const code = pairingRequests === 1 ? 'abcd2345' : 'WXYZ6789';
        currentStatus = 'pending';
        // Simulate a status endpoint that does not echo the pairing code back.
        currentPairingCode = null;
        return {
          body: {
            status: 'pending',
            phoneNumber: (request.body as { phoneNumber: string }).phoneNumber,
            connectedAt: null,
            pairingCode: code,
            qrPayload: null,
          },
        };
      }
      return baseHandler(request);
    });
    const client = new ApiClient({
      baseUrl: 'https://engine.example',
      getToken: () => 'test-token',
    });
    const repositories = createApiRepositories(client, { role: 'owner' });

    render(<App repositories={repositories} initialPath="/connect-whatsapp" />);

    fireEvent.click(await screen.findByRole('button', { name: 'الربط برقم الهاتف' }));
    fireEvent.change(screen.getByLabelText(/رقم الهاتف مع رمز الدولة/), {
      target: { value: '+966 50 123 4567' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'متابعة' }));

    const firstCode = await screen.findByTestId('pairing-code');
    expect(firstCode).toHaveTextContent('ABCD-2345');

    const statusRequests = () =>
      mock.requests.filter(
        (request) => request.method === 'GET' && request.path === '/api/whatsapp-link/status',
      ).length;
    const beforeRefresh = statusRequests();
    fireEvent.click(screen.getByRole('button', { name: 'تحديث الحالة' }));
    await waitFor(() => expect(statusRequests()).toBeGreaterThan(beforeRefresh));
    expect(screen.getByTestId('pairing-code')).toHaveTextContent('ABCD-2345');

    const writeText = installClipboard();
    fireEvent.click(screen.getByRole('button', { name: 'نسخ الرمز' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('ABCD2345'));

    fireEvent.click(screen.getByRole('button', { name: 'طلب رمز جديد' }));
    await waitFor(() => expect(screen.getByTestId('pairing-code')).toHaveTextContent('WXYZ-6789'));
    expect(screen.queryByText('ABCD-2345')).not.toBeInTheDocument();

    currentStatus = 'connected';
    currentPairingCode = null;
    fireEvent.click(screen.getByRole('button', { name: 'تحديث الحالة' }));
    await waitFor(() =>
      expect(screen.getByTestId('whatsapp-status-badge')).toHaveTextContent('متصل'),
    );
    expect(screen.queryByTestId('pairing-code')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'تعليمات الربط' })).not.toBeInTheDocument();
    const postConnection = screen.getByRole('region', { name: 'تعليمات ما بعد الربط' });
    expect(within(postConnection).getAllByRole('listitem')).toHaveLength(3);
    expect(screen.queryByRole('region', { name: 'رمز QR للربط' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'طلب رمز جديد' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إنشاء رمز QR' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إعادة الربط' })).not.toBeInTheDocument();
    expect(screen.getByText(/الرقم مرتبط بمحرك صاحي للشقق/)).toBeInTheDocument();
  });

  it.each([404, 405, 501])(
    'shows a clear linking unavailable state when the engine returns %i',
    async (status) => {
      const baseHandler = defaultApiHandler();
      installApiMock((request) => {
        if (request.path.startsWith('/api/whatsapp-link/')) {
          return { status, body: { error: 'not_ready' } };
        }
        return baseHandler(request);
      });
      const client = new ApiClient({
        baseUrl: 'https://engine.example',
        getToken: () => 'test-token',
      });
      const repositories = createApiRepositories(client, { role: 'owner' });

      render(<App repositories={repositories} initialPath="/connect-whatsapp" />);

      expect(await screen.findByText(/ربط واتساب غير متاح حالياً/)).toBeInTheDocument();
      expect(screen.queryByTestId('pairing-qr')).not.toBeInTheDocument();
      expect(screen.queryByTestId('pairing-code')).not.toBeInTheDocument();
      expect(screen.queryByText('واتساب غير متصل')).not.toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'تعليمات الربط' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'إعادة المحاولة' })).toBeInTheDocument();
    },
  );

  it.each([
    {
      label: '403',
      status: 403,
      error: 'forbidden',
      message: /ما عندك صلاحية/,
    },
    {
      label: '502',
      status: 502,
      error: 'bad_gateway',
      message: /صار خطأ في محرك صاحي للشقق/,
    },
  ])('shows an explicit error with retry when status fails with $label', async ({ status, error, message }) => {
    let failing = true;
    const baseHandler = defaultApiHandler();
    installApiMock((request) => {
      if (failing && request.method === 'GET' && request.path === '/api/whatsapp-link/status') {
        return { status, body: { error } };
      }
      return baseHandler(request);
    });
    const client = new ApiClient({
      baseUrl: 'https://engine.example',
      getToken: () => 'test-token',
    });
    const repositories = createApiRepositories(client, { role: 'owner' });

    render(<App repositories={repositories} initialPath="/connect-whatsapp" />);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'إعادة المحاولة' })).toBeInTheDocument();
    expect(screen.queryByText('واتساب غير متصل')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'تعليمات الربط' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'رمز QR للربط' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('whatsapp-status-badge')).not.toBeInTheDocument();

    failing = false;
    fireEvent.click(screen.getByRole('button', { name: 'إعادة المحاولة' }));
    expect(await screen.findByTestId('whatsapp-status-badge')).toHaveTextContent('متصل');
  });

  it('shows an explicit error with retry when the status request fails on the network', async () => {
    let offline = true;
    const baseHandler = defaultApiHandler();
    const fetchImpl: typeof fetch = async (input, init) => {
      if (offline) throw new TypeError('offline');
      const url =
        typeof input === 'string'
          ? new URL(input)
          : input instanceof URL
            ? input
            : new URL(input.url);
      const method = (init?.method ?? 'GET').toUpperCase();
      let body: unknown;
      if (typeof init?.body === 'string') body = JSON.parse(init.body) as unknown;
      const reply = baseHandler({
        method,
        path: `${url.pathname}${url.search}`,
        body,
        headers: {},
      });
      if (!reply) {
        return new Response(JSON.stringify({ error: 'not_found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify(reply.body ?? {}), {
        status: reply.status ?? 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };
    const client = new ApiClient({
      baseUrl: 'https://engine.example',
      getToken: () => 'test-token',
      fetchImpl,
    });
    const repositories = createApiRepositories(client, { role: 'owner' });

    render(<App repositories={repositories} initialPath="/connect-whatsapp" />);

    expect(
      await screen.findByText(/تعذّر الاتصال بمحرك صاحي للشقق/),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'إعادة المحاولة' })).toBeInTheDocument();
    expect(screen.queryByText('واتساب غير متصل')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'تعليمات الربط' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'رمز QR للربط' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('whatsapp-status-badge')).not.toBeInTheDocument();

    offline = false;
    fireEvent.click(screen.getByRole('button', { name: 'إعادة المحاولة' }));
    expect(await screen.findByTestId('whatsapp-status-badge')).toHaveTextContent('متصل');
  });

  it('surfaces an unavailable error instead of fake QR or pairing code when link actions fail', async () => {
    const baseHandler = defaultApiHandler({
      whatsapp: {
        status: 'disconnected',
        phoneNumber: '+1 (555) 650-6238',
        connectedAt: null,
        pairingCode: null,
        qrPayload: null,
      },
    });
    installApiMock((request) => {
      if (request.method === 'POST' && request.path.startsWith('/api/whatsapp-link/')) {
        return { status: 405, body: { error: 'method_not_allowed' } };
      }
      return baseHandler(request);
    });
    const client = new ApiClient({
      baseUrl: 'https://engine.example',
      getToken: () => 'test-token',
    });
    const repositories = createApiRepositories(client, { role: 'owner' });

    render(<App repositories={repositories} initialPath="/connect-whatsapp" />);

    fireEvent.click(await screen.findByRole('button', { name: 'إعادة الربط' }));
    expect((await screen.findAllByText(/ربط واتساب غير متاح حالياً/)).length).toBeGreaterThan(0);
    expect(screen.queryByTestId('pairing-qr')).not.toBeInTheDocument();
    expect(screen.queryByTestId('pairing-code')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'الربط برقم الهاتف' }));
    fireEvent.change(screen.getByLabelText(/رقم الهاتف مع رمز الدولة/), {
      target: { value: '+966 50 123 4567' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'متابعة' }));
    expect((await screen.findAllByText(/ربط واتساب غير متاح حالياً/)).length).toBeGreaterThan(0);
    expect(screen.queryByTestId('pairing-code')).not.toBeInTheDocument();
    expect(screen.queryByTestId('pairing-qr')).not.toBeInTheDocument();
  });

  it('shows the explicit connecting state without QR or disconnected styling', async () => {
    const baseHandler = defaultApiHandler({
      whatsapp: {
        status: 'connecting',
        phoneNumber: '+966 50 123 4567',
        connectedAt: null,
        pairingCode: null,
        qrPayload: 'https://web.whatsapp.com/#hidden-during-connecting',
      },
    });
    installApiMock((request) => baseHandler(request));
    const client = new ApiClient({
      baseUrl: 'https://engine.example',
      getToken: () => 'test-token',
    });
    const repositories = createApiRepositories(client, { role: 'owner' });

    render(<App repositories={repositories} initialPath="/connect-whatsapp" />);

    const badge = await screen.findByTestId('whatsapp-status-badge');
    expect(badge).toHaveTextContent('قيد الربط');
    expect(badge.className).not.toMatch(/red/);
    expect(await screen.findByText(/لحظات ويصير الرقم نشط/)).toBeInTheDocument();
    expect(screen.getByTestId('whatsapp-connecting-state')).toBeInTheDocument();
    expect(screen.queryByTestId('pairing-qr')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'رمز QR للربط' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'تعليمات الربط' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'تعليمات ما بعد الربط' })).not.toBeInTheDocument();
    expect(screen.queryByText('واتساب غير متصل')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إعادة الربط' })).not.toBeInTheDocument();
    expect(screen.queryByText('واتساب مرتبط ويعمل')).not.toBeInTheDocument();
  });

  it('stops polling once WhatsApp reports connected', async () => {
    vi.useFakeTimers();
    const baseHandler = defaultApiHandler();
    const mock = installApiMock((request) => baseHandler(request));
    const client = new ApiClient({
      baseUrl: 'https://engine.example',
      getToken: () => 'test-token',
    });
    const repositories = createApiRepositories(client, { role: 'owner' });

    render(<App repositories={repositories} initialPath="/connect-whatsapp" />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByTestId('whatsapp-status-badge')).toHaveTextContent('متصل');
    const statusRequests = () =>
      mock.requests.filter(
        (request) => request.method === 'GET' && request.path === '/api/whatsapp-link/status',
      ).length;
    const before = statusRequests();
    expect(before).toBeGreaterThan(0);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(12_000);
    });
    expect(statusRequests()).toBe(before);
  });

  it('shows an honest error after the 120s connecting timeout and returns to QR display on retry', async () => {
    vi.useFakeTimers();
    const baseHandler = defaultApiHandler({
      whatsapp: {
        status: 'connecting',
        phoneNumber: '+966 50 123 4567',
        connectedAt: null,
        pairingCode: null,
        qrPayload: null,
      },
    });
    installApiMock((request) => baseHandler(request));
    const client = new ApiClient({
      baseUrl: 'https://engine.example',
      getToken: () => 'test-token',
    });
    const repositories = createApiRepositories(client, { role: 'owner' });

    render(<App repositories={repositories} initialPath="/connect-whatsapp" />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByTestId('whatsapp-status-badge')).toHaveTextContent('قيد الربط');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(119_999);
    });
    expect(screen.queryByTestId('whatsapp-connecting-error')).not.toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    const connectingError = screen.getByTestId('whatsapp-connecting-error');
    expect(connectingError).toHaveTextContent(/تعذّر إكمال ربط واتساب/);
    expect(connectingError).toHaveTextContent(/120/);
    expect(screen.queryByTestId('whatsapp-connecting-state')).not.toBeInTheDocument();
    expect(screen.queryByTestId('pairing-qr')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'إعادة المحاولة' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.queryByTestId('whatsapp-connecting-error')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'رمز QR للربط' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'إنشاء رمز QR' })).toBeInTheDocument();
    expect(screen.queryByTestId('pairing-qr')).not.toBeInTheDocument();
  });

  it('shows an honest error with retry returning to QR display when status fails while connecting', async () => {
    let failing = false;
    let currentStatus: 'connecting' | 'disconnected' = 'connecting';
    const baseHandler = defaultApiHandler();
    installApiMock((request) => {
      if (request.method === 'GET' && request.path === '/api/whatsapp-link/status') {
        if (failing) return { status: 502, body: { error: 'bad_gateway' } };
        return {
          body: {
            status: currentStatus,
            phoneNumber: '+966 50 123 4567',
            connectedAt: null,
            pairingCode: null,
            qrPayload: null,
          },
        };
      }
      return baseHandler(request);
    });
    const client = new ApiClient({
      baseUrl: 'https://engine.example',
      getToken: () => 'test-token',
    });
    const repositories = createApiRepositories(client, { role: 'owner' });

    render(<App repositories={repositories} initialPath="/connect-whatsapp" />);
    expect(await screen.findByTestId('whatsapp-connecting-state')).toBeInTheDocument();

    failing = true;
    fireEvent.click(screen.getByRole('button', { name: 'تحديث الحالة' }));
    expect(await screen.findByText(/صار خطأ في محرك صاحي للشقق/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'إعادة المحاولة' })).toBeInTheDocument();
    expect(screen.queryByTestId('whatsapp-connecting-state')).not.toBeInTheDocument();
    expect(screen.queryByText('واتساب غير متصل')).not.toBeInTheDocument();

    failing = false;
    currentStatus = 'disconnected';
    fireEvent.click(screen.getByRole('button', { name: 'إعادة المحاولة' }));
    expect(await screen.findByRole('region', { name: 'رمز QR للربط' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'إنشاء رمز QR' })).toBeInTheDocument();
    expect(screen.queryByTestId('whatsapp-connecting-state')).not.toBeInTheDocument();
  });

  it.each(['unknown', 'not_connected'])(
    'keeps %s QR state unknown, shows the create QR action, never labels it disconnected, and retries automatically',
    async (rawStatus) => {
      vi.useFakeTimers();
      const baseHandler = defaultApiHandler();
      const mock = installApiMock((request) => {
        if (request.method === 'GET' && request.path === '/api/whatsapp-link/status') {
          return {
            body: {
              status: rawStatus,
              qrStatus: rawStatus,
              phoneNumber: '+966 50 123 4567',
              connectedAt: null,
              pairingCode: null,
              qrPayload: null,
            },
          };
        }
        return baseHandler(request);
      });
      const client = new ApiClient({
        baseUrl: 'https://engine.example',
        getToken: () => 'test-token',
      });
      const repositories = createApiRepositories(client, { role: 'owner' });
      render(<App repositories={repositories} initialPath="/connect-whatsapp" />);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(screen.getByTestId('whatsapp-status-badge')).toHaveTextContent('حالة غير معروفة');
      const unknownState = screen.getByTestId('whatsapp-unknown-state');
      expect(unknownState).toHaveTextContent(/ما قدرنا نحدد حالة ربط واتساب حالياً/);
      expect(unknownState).toHaveTextContent(/دون اعتبار الرقم غير متصل/);
      expect(screen.queryByText('واتساب غير متصل')).not.toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'رمز QR للربط' })).not.toBeInTheDocument();
      const createQr = within(unknownState).getByRole('button', { name: 'إنشاء رمز QR' });
      expect(createQr).toBeEnabled();
      const statusRequests = () =>
        mock.requests.filter(
          (request) => request.method === 'GET' && request.path === '/api/whatsapp-link/status',
        ).length;
      const before = statusRequests();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(4_000);
      });
      expect(statusRequests()).toBeGreaterThan(before);

      await act(async () => {
        fireEvent.click(createQr);
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(
        mock.requests.some(
          (request) =>
            request.method === 'POST' && request.path === '/api/whatsapp-link/qr',
        ),
      ).toBe(true);
    },
  );

  it('renders a valid QR for a pending real-engine legacy available payload', async () => {
    const baseHandler = defaultApiHandler();
    installApiMock((request) => {
      if (request.method === 'GET' && request.path === '/api/whatsapp-link/status') {
        return {
          body: {
            status: 'pending',
            qrStatus: 'available',
            phoneNumber: '+966 50 123 4567',
            connectedAt: null,
            pairingCode: null,
            qrPayload: 'https://web.whatsapp.com/#engine-legacy-available-qr',
          },
        };
      }
      return baseHandler(request);
    });
    const client = new ApiClient({
      baseUrl: 'https://engine.example',
      getToken: () => 'test-token',
    });
    const repositories = createApiRepositories(client, { role: 'owner' });
    render(<App repositories={repositories} initialPath="/connect-whatsapp" />);

    expect(await screen.findByTestId('whatsapp-status-badge')).toHaveTextContent('قيد الربط');
    expect(await screen.findByTestId('pairing-qr')).toHaveAttribute(
      'aria-label',
      'رمز QR لربط واتساب',
    );
    expect(screen.queryByTestId('whatsapp-unknown-state')).not.toBeInTheDocument();
    expect(screen.queryByText('واتساب غير متصل')).not.toBeInTheDocument();
  });

  it('never lets unknownQrState override a pending connection with a valid QR payload', async () => {
    const baseHandler = defaultApiHandler();
    installApiMock((request) => {
      if (request.method === 'GET' && request.path === '/api/whatsapp-link/status') {
        return {
          body: {
            status: 'pending',
            qrStatus: 'unknown',
            phoneNumber: '+966 50 123 4567',
            connectedAt: null,
            pairingCode: null,
            qrPayload: 'https://web.whatsapp.com/#engine-pending-payload-qr',
          },
        };
      }
      return baseHandler(request);
    });
    const client = new ApiClient({
      baseUrl: 'https://engine.example',
      getToken: () => 'test-token',
    });
    const repositories = createApiRepositories(client, { role: 'owner' });
    render(<App repositories={repositories} initialPath="/connect-whatsapp" />);

    expect(await screen.findByTestId('whatsapp-status-badge')).toHaveTextContent('قيد الربط');
    expect(await screen.findByTestId('pairing-qr')).toHaveAttribute(
      'aria-label',
      'رمز QR لربط واتساب',
    );
    expect(screen.queryByTestId('whatsapp-unknown-state')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إنشاء رمز QR' })).not.toBeInTheDocument();
  });

  it('shows waiting with auto-retry during a QR regeneration gap, not an error banner', async () => {
    vi.useFakeTimers();
    const baseHandler = defaultApiHandler();
    const mock = installApiMock((request) => {
      if (request.method === 'GET' && request.path === '/api/whatsapp-link/status') {
        return {
          body: {
            status: 'pending',
            qrStatus: 'waiting',
            phoneNumber: '+966 50 123 4567',
            connectedAt: null,
            pairingCode: null,
            qrPayload: null,
          },
        };
      }
      return baseHandler(request);
    });
    const client = new ApiClient({
      baseUrl: 'https://engine.example',
      getToken: () => 'test-token',
    });
    const repositories = createApiRepositories(client, { role: 'owner' });
    render(<App repositories={repositories} initialPath="/connect-whatsapp" />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    const waiting = screen.getByTestId('whatsapp-qr-preparing');
    expect(waiting).toHaveTextContent(/بانتظار تجهيز رمز QR/);
    expect(screen.getByRole('button', { name: 'إنشاء رمز QR' })).toBeInTheDocument();
    expect(screen.queryByText(/صار خطأ في محرك صاحي للشقق/)).not.toBeInTheDocument();
    const statusRequests = () =>
      mock.requests.filter(
        (request) => request.method === 'GET' && request.path === '/api/whatsapp-link/status',
      ).length;
    const before = statusRequests();
    expect(before).toBeGreaterThan(0);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4_000);
    });
    expect(statusRequests()).toBeGreaterThan(before);
  });

  it('shows the explicit phone mismatch reason from the engine (STAY-02)', async () => {
    const baseHandler = defaultApiHandler({
      whatsapp: {
        status: 'disconnected',
        error: 'phone_mismatch',
        phoneNumber: '+966 50 123 4567',
        connectedAt: null,
        pairingCode: null,
        qrPayload: null,
      },
    });
    installApiMock((request) => baseHandler(request));
    const client = new ApiClient({
      baseUrl: 'https://engine.example',
      getToken: () => 'test-token',
    });
    const repositories = createApiRepositories(client, { role: 'owner' });
    render(<App repositories={repositories} initialPath="/connect-whatsapp" />);
    const alert = await screen.findByTestId('whatsapp-phone-mismatch');
    expect(alert).toHaveTextContent(
      'رقم الربط مختلف عن رقم المنشأة المسجل. استخدم رقم المنشأة نفسه أو حدّثه عبر رمز الاقتران.',
    );
  });
});

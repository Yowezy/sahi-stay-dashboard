import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../../App';
import { ApiClient } from '../../data/api/ApiClient';
import { createApiRepositories } from '../../data/api/createApiRepositories';
import { defaultApiHandler, installApiMock } from '../../test/apiMock';
import { renderApp } from '../../test/renderApp';

describe('Connect WhatsApp page', () => {
  it('shows live connection states, a real QR, phone pairing code and Arabic instructions', async () => {
    const { repositories } = renderApp('/connect-whatsapp');
    await screen.findByRole('heading', { name: 'ربط واتساب', level: 1 });

    const badge = await screen.findByTestId('whatsapp-status-badge');
    expect(badge).toHaveTextContent('متصل');
    expect(screen.getByText('واتساب مرتبط ويعمل')).toBeInTheDocument();
    expect(screen.queryByTestId('pairing-qr')).not.toBeInTheDocument();

    const instructions = screen.getByRole('region', { name: 'تعليمات الربط' });
    const orderedSteps = instructions.querySelector('ol');
    expect(orderedSteps).not.toBeNull();
    expect(orderedSteps!.querySelectorAll('li')).toHaveLength(5);
    expect(within(instructions).getByText(/الأجهزة المرتبطة/)).toBeInTheDocument();
    expect(within(instructions).getByText('ربط جهاز')).toBeInTheDocument();
    expect(within(instructions).getByText(/8 خانات/)).toBeInTheDocument();
    expect(within(instructions).getByText(/لا تشارك رمز QR/)).toBeInTheDocument();
    expect(within(instructions).getByText('صاحي للشقق')).toBeInTheDocument();
    expect(within(instructions).getByText('+966 55 123 4567')).toBeInTheDocument();

    // Disconnect locally: the alert offers relinking and QR pairing can start.
    fireEvent.click(screen.getByRole('button', { name: 'محاكاة الانقطاع' }));
    await waitFor(() => expect(badge).toHaveTextContent('غير متصل'));
    expect((await repositories.whatsapp.get()).status).toBe('disconnected');
    expect(await screen.findByText('واتساب غير متصل')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'إعادة الربط' }));
    await waitFor(() => expect(badge).toHaveTextContent('قيد الربط'));
    const pendingQr = await repositories.whatsapp.get();
    expect(pendingQr.status).toBe('pending');
    expect(pendingQr.pairingCode).toBeNull();
    expect(pendingQr.qrPayload).toContain('sahi-stay://whatsapp-link?token=');
    const qr = await screen.findByTestId('pairing-qr');
    expect(qr).toHaveAttribute('aria-label', 'رمز QR لربط واتساب');
    expect(qr.querySelectorAll('rect').length).toBeGreaterThan(10);

    // Link with a phone number: 8-character pairing code in separate boxes.
    fireEvent.click(screen.getByRole('tab', { name: 'الربط برقم الهاتف' }));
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
    const boxes = await screen.findAllByTestId('pairing-code-box');
    expect(boxes).toHaveLength(8);
    const pendingCode = await repositories.whatsapp.get();
    expect(boxes.map((box) => box.textContent).join('')).toBe(pendingCode.pairingCode);
    expect(screen.getByRole('button', { name: 'طلب رمز جديد' })).toBeInTheDocument();

    // Simulate a reconnect: live state returns to connected without reloading.
    fireEvent.click(screen.getByRole('button', { name: 'محاكاة الاتصال' }));
    await waitFor(() => expect(badge).toHaveTextContent('متصل'));
    expect((await repositories.whatsapp.get()).status).toBe('connected');
    await waitFor(() => {
      expect(screen.queryByTestId('pairing-qr')).not.toBeInTheDocument();
      expect(screen.queryAllByTestId('pairing-code-box')).toHaveLength(0);
    });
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
      expect(screen.queryAllByTestId('pairing-code-box')).toHaveLength(0);
      expect(screen.getByRole('button', { name: 'إعادة المحاولة' })).toBeInTheDocument();
    },
  );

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
    expect(screen.queryAllByTestId('pairing-code-box')).toHaveLength(0);

    fireEvent.click(screen.getByRole('tab', { name: 'الربط برقم الهاتف' }));
    fireEvent.change(screen.getByLabelText(/رقم الهاتف مع رمز الدولة/), {
      target: { value: '+966 50 123 4567' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'متابعة' }));
    expect((await screen.findAllByText(/ربط واتساب غير متاح حالياً/)).length).toBeGreaterThan(0);
    expect(screen.queryAllByTestId('pairing-code-box')).toHaveLength(0);
    expect(screen.queryByTestId('pairing-qr')).not.toBeInTheDocument();
  });
});

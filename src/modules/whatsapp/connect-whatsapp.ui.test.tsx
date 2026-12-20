import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/renderApp';

describe('Connect WhatsApp page', () => {
  it('shows live connection states, QR pairing placeholder and Arabic instructions', async () => {
    const { repositories } = renderApp('/connect-whatsapp');
    await screen.findByRole('heading', { name: 'ربط واتساب', level: 1 });

    const badge = await screen.findByTestId('whatsapp-status-badge');
    expect(badge).toHaveTextContent('متصل');
    expect(screen.getByText('واتساب مرتبط ويعمل')).toBeInTheDocument();
    expect(screen.queryByTestId('pairing-qr')).not.toBeInTheDocument();

    const instructions = screen.getByRole('region', { name: 'تعليمات الربط' });
    expect(within(instructions).getByText(/الأجهزة المرتبطة/)).toBeInTheDocument();
    expect(within(instructions).getByText('ربط جهاز')).toBeInTheDocument();
    expect(within(instructions).getByText(/لا تشارك رمز QR/)).toBeInTheDocument();
    expect(within(instructions).getByText('صاحي للشقق')).toBeInTheDocument();
    expect(within(instructions).getByText('+966 55 123 4567')).toBeInTheDocument();

    // Simulate a disconnect: QR appears as a muted placeholder and pairing can start.
    fireEvent.click(screen.getByRole('button', { name: 'محاكاة الانقطاع' }));
    await waitFor(() => expect(badge).toHaveTextContent('غير متصل'));
    expect((await repositories.whatsapp.get()).status).toBe('disconnected');
    expect(await screen.findByTestId('pairing-qr')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'بدء الربط بواتساب' }));
    await waitFor(() => expect(badge).toHaveTextContent('قيد الربط'));
    const pending = await repositories.whatsapp.get();
    expect(pending.status).toBe('pending');
    expect(pending.pairingCode).toMatch(/^SAHI-[A-Z0-9]{6}$/);
    expect(pending.qrPayload).toContain(pending.pairingCode!);
    expect(await screen.findByText(pending.pairingCode!)).toBeInTheDocument();
    expect(screen.getByTestId('pairing-qr')).toHaveAttribute(
      'aria-label',
      'رمز QR توضيحي لربط واتساب',
    );
    expect(screen.getByRole('button', { name: 'إنشاء رمز ربط جديد' })).toBeInTheDocument();

    // Simulate a reconnect back to the connected state.
    fireEvent.click(screen.getByRole('button', { name: 'محاكاة الاتصال' }));
    await waitFor(() => expect(badge).toHaveTextContent('متصل'));
    expect((await repositories.whatsapp.get()).status).toBe('connected');
    await waitFor(() => {
      expect(screen.queryByTestId('pairing-qr')).not.toBeInTheDocument();
    });
  });
});

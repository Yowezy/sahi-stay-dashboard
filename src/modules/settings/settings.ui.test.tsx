import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/renderApp';

describe('Settings page', () => {
  it('shows read-only WhatsApp details and validates/saves stay settings with dirty tracking', async () => {
    const { repositories, user } = renderApp('/settings');
    await screen.findByRole('heading', { name: 'الإعدادات', level: 1 });

    const stayName = await screen.findByLabelText(/اسم المنشأة/);
    const mapsUrl = screen.getByLabelText(/رابط Google Maps/);
    const checkIn = screen.getByLabelText(/وقت الدخول/);
    const checkOut = screen.getByLabelText(/وقت الخروج/);
    const supportPhone = screen.getByLabelText(/رقم التواصل مع الضيوف/);
    const paymentInstructions = screen.getByLabelText(/تعليمات الدفع/);
    const staffHandoff = screen.getByRole('switch', { name: 'التحويل لموظف' });
    expect(staffHandoff).toHaveAttribute('aria-checked', 'false');

    // WhatsApp details come from the settings panel and are display-only.
    const panel = screen.getByRole('region', { name: 'حالة اتصال واتساب' });
    expect(within(panel).getByText('+966 55 123 4567')).toBeInTheDocument();
    expect(within(panel).getByText('+1 (555) 650-6238')).toBeInTheDocument();
    expect(within(panel).getByText('متصل')).toBeInTheDocument();
    expect(within(panel).getByRole('link', { name: 'ربط واتساب' })).toHaveAttribute(
      'href',
      '#/connect-whatsapp',
    );

    const saveButton = screen.getByRole('button', { name: 'حفظ الإعدادات' });
    const resetButton = screen.getByRole('button', { name: 'استعادة القيم المحفوظة' });
    expect(saveButton).toBeDisabled();
    expect(resetButton).toBeDisabled();

    fireEvent.change(stayName, { target: { value: 'صاحي للشقق الرياض' } });
    fireEvent.change(mapsUrl, { target: { value: '' } });
    fireEvent.change(checkIn, { target: { value: '16:00' } });
    fireEvent.change(checkOut, { target: { value: '11:00' } });
    fireEvent.change(supportPhone, { target: { value: 'abc' } });
    fireEvent.click(staffHandoff);
    expect(staffHandoff).toHaveAttribute('aria-checked', 'true');
    expect(saveButton).toBeEnabled();

    await user.click(saveButton);
    expect(
      (await screen.findAllByText('حط رابط خرائط Google صحيح')).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText(/رقم التواصل غير صحيح/).length).toBeGreaterThan(0);
    expect((await repositories.settings.get()).stayName).toBe('صاحي للشقق');

    // Invalid Google Maps link is rejected.
    fireEvent.change(mapsUrl, { target: { value: 'https://example.com/maps' } });
    fireEvent.change(supportPhone, { target: { value: '0551234567' } });
    await user.click(saveButton);
    expect(
      (await screen.findAllByText(/رابط Google Maps غير صحيح/)).length,
    ).toBeGreaterThan(0);

    // Fixing the link saves the full draft and resets dirty state.
    fireEvent.change(mapsUrl, {
      target: { value: 'https://maps.google.com/?q=sahi-stay-riyadh' },
    });
    expect(screen.getByRole('link', { name: 'فتح الرابط' })).toHaveAttribute(
      'href',
      'https://maps.google.com/?q=sahi-stay-riyadh',
    );
    await user.click(saveButton);
    await waitFor(async () => {
      const settings = await repositories.settings.get();
      expect(settings).toMatchObject({
        stayName: 'صاحي للشقق الرياض',
        mapsUrl: 'https://maps.google.com/?q=sahi-stay-riyadh',
        checkInTime: '16:00',
        checkOutTime: '11:00',
        supportPhone: '0551234567',
        staffHandoffEnabled: true,
      });
      // Read-only fields stay untouched.
      expect(settings.ownerAlertNumber).toBe('+966 55 123 4567');
      expect(settings.whatsappNumber).toBe('+1 (555) 650-6238');
    });
    await waitFor(() => expect(saveButton).toBeDisabled());

    // Editing then resetting restores the saved baseline without hitting the repository.
    fireEvent.change(stayName, { target: { value: 'اسم غير محفوظ' } });
    expect(saveButton).toBeEnabled();
    fireEvent.click(resetButton);
    expect(stayName).toHaveValue('صاحي للشقق الرياض');
    expect(staffHandoff).toHaveAttribute('aria-checked', 'true');
    expect(saveButton).toBeDisabled();
    expect((paymentInstructions as HTMLTextAreaElement).value).toContain('IBAN');
  });
});

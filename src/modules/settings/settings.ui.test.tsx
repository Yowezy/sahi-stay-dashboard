import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createLocalRepositories } from '../../data';
import { createSeedData } from '../../data/seed';
import { STORAGE_KEY } from '../../data/local/LocalDatabase';
import { MemoryStorage } from '../../test/memoryStorage';
import { FIXED_TODAY, renderApp } from '../../test/renderApp';

describe('Settings page', () => {
  it('shows read-only WhatsApp details and validates/saves stay settings with dirty tracking', async () => {
    const { repositories, user } = renderApp('/settings');
    await screen.findByRole('heading', { name: 'الإعدادات', level: 1 });

    const stayName = await screen.findByLabelText(/اسم المنشأة/);
    expect(screen.queryByLabelText(/الحي والموقع/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/رابط Google Maps/)).not.toBeInTheDocument();
    const checkIn = screen.getByLabelText(/وقت الدخول/);
    const checkOut = screen.getByLabelText(/وقت الخروج/);
    const supportPhone = screen.getByLabelText(/رقم التواصل مع الضيوف/);
    const ownerAlertNumber = screen.getByLabelText(/رقم جوال تنبيهات المالك/);
    const paymentInstructions = screen.getByLabelText(/تعليمات الدفع/);
    const bankName = screen.getByLabelText(/اسم البنك/);
    const accountName = screen.getByLabelText(/اسم الحساب/);
    const iban = screen.getByLabelText(/رقم الآيبان/);
    const staffHandoff = screen.getByRole('switch', { name: 'التحويل لموظف' });
    expect(ownerAlertNumber).toHaveValue('+966 55 123 4567');
    expect(bankName).toHaveValue('بنك تجريبي');
    expect(accountName).toHaveValue('صاحي للشقق');
    expect(iban).toHaveValue('SA0000000000000000000000');
    expect(staffHandoff).toHaveAttribute('aria-checked', 'false');
    // The whole switch row is its label: tapping the text toggles once,
    // and tapping the switch itself does not double-toggle.
    await user.click(screen.getByText('التحويل لموظف', { selector: 'span' }));
    expect(staffHandoff).toHaveAttribute('aria-checked', 'true');
    await user.click(staffHandoff);
    expect(staffHandoff).toHaveAttribute('aria-checked', 'false');

    // WhatsApp status is one link row to the connection page, not a duplicated panel.
    const waRow = screen.getByRole('link', { name: /حالة اتصال واتساب/ });
    expect(waRow).toHaveAttribute('href', '#/connect-whatsapp');
    expect(waRow).toHaveTextContent('متصل');
    expect(screen.queryByRole('region', { name: 'ملخص أوقات الدخول والخروج' })).not.toBeInTheDocument();

    const saveButton = screen.getByRole('button', { name: 'حفظ الإعدادات' });
    const resetButton = screen.getByRole('button', { name: 'استعادة القيم المحفوظة' });
    expect(saveButton).toBeDisabled();
    expect(resetButton).toBeDisabled();

    fireEvent.change(stayName, { target: { value: 'صاحي للشقق الرياض' } });
    fireEvent.change(checkIn, { target: { value: '16:00' } });
    fireEvent.change(checkOut, { target: { value: '11:00' } });
    fireEvent.change(supportPhone, { target: { value: 'abc' } });
    fireEvent.change(ownerAlertNumber, { target: { value: '12' } });
    fireEvent.click(staffHandoff);
    expect(staffHandoff).toHaveAttribute('aria-checked', 'true');
    expect(saveButton).toBeEnabled();

    await user.click(saveButton);
    expect(screen.getAllByText(/رقم التواصل غير صحيح/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/رقم جوال تنبيهات المالك غير صحيح/).length).toBeGreaterThan(0);
    expect((await repositories.settings.get()).stayName).toBe('صاحي للشقق');

    // Fixing phone fields saves the full draft and resets dirty state.
    fireEvent.change(supportPhone, { target: { value: '0551234567' } });
    fireEvent.change(ownerAlertNumber, { target: { value: '0500000009' } });
    await user.click(saveButton);
    await waitFor(async () => {
      const settings = await repositories.settings.get();
      expect(settings).toMatchObject({
        stayName: 'صاحي للشقق الرياض',
        checkInTime: '16:00',
        checkOutTime: '11:00',
        supportPhone: '0551234567',
        alertPhone: '0500000009',
        ownerAlertNumber: '0500000009',
        alertPhoneConfigured: true,
        bankName: 'بنك تجريبي',
        accountName: 'صاحي للشقق',
        iban: 'SA0000000000000000000000',
        staffHandoffEnabled: true,
      });
      // Establishment location/maps fields are gone and read-only fields stay untouched.
      expect(settings).not.toHaveProperty('location');
      expect(settings).not.toHaveProperty('mapsUrl');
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
    expect((paymentInstructions as HTMLTextAreaElement).value).toContain('حوّل');
    expect(ownerAlertNumber).toHaveValue('0500000009');
    expect(screen.queryByText(/بيانات التحويل غير مكتملة/)).not.toBeInTheDocument();
  });

  it('shows owner alert fallback/business-number warnings and missing transfer details, then saves them', async () => {
    const storage = new MemoryStorage();
    const seed = createSeedData(FIXED_TODAY);
    seed.settings.ownerPhone = seed.settings.whatsappNumber;
    seed.settings.ownerAlertNumber = seed.settings.whatsappNumber;
    seed.settings.alertPhone = seed.settings.whatsappNumber;
    seed.settings.alertPhoneConfigured = false;
    seed.settings.bankName = '';
    seed.settings.accountName = '';
    seed.settings.iban = '';
    seed.settings.paymentInstructions = 'حوّل المبلغ ثم أرسل الإيصال.';
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ schemaVersion: 1, seedDate: FIXED_TODAY, ...seed }),
    );
    const { repositories, user } = renderApp('/settings', storage);
    await screen.findByRole('heading', { name: 'الإعدادات', level: 1 });

    expect(await screen.findByText(/رقم جوال تنبيهات المالك مطابق لرقم واتساب المنشأة/)).toBeInTheDocument();
    expect(screen.getByText(/لا يوجد رقم مخصص لتنبيهات المالك/)).toBeInTheDocument();
    expect(screen.getByText(/بيانات التحويل غير مكتملة/)).toBeInTheDocument();
    expect(screen.getByText(/اسم البنك، اسم الحساب، رقم الآيبان/)).toBeInTheDocument();

    const ownerAlertNumber = screen.getByLabelText(/رقم جوال تنبيهات المالك/);
    expect(ownerAlertNumber).toHaveValue('');
    const bankName = screen.getByLabelText(/اسم البنك/);
    const accountName = screen.getByLabelText(/اسم الحساب/);
    const iban = screen.getByLabelText(/رقم الآيبان/);
    fireEvent.change(ownerAlertNumber, { target: { value: '0500000009' } });
    fireEvent.change(bankName, { target: { value: 'بنك تجريبي' } });
    fireEvent.change(accountName, { target: { value: 'صاحي للشقق' } });
    fireEvent.change(iban, { target: { value: 'sa00 0000 0000 0000 0000 0000' } });
    await user.click(screen.getByRole('button', { name: 'حفظ الإعدادات' }));

    await waitFor(async () => {
      const saved = await repositories.settings.get();
      expect(saved).toMatchObject({
        alertPhone: '0500000009',
        ownerAlertNumber: '0500000009',
        alertPhoneConfigured: true,
        bankName: 'بنك تجريبي',
        accountName: 'صاحي للشقق',
        iban: 'SA0000000000000000000000',
      });
    });
    expect(screen.queryByText(/مطابق لرقم واتساب المنشأة/)).not.toBeInTheDocument();
    expect(screen.queryByText(/بيانات التحويل غير مكتملة/)).not.toBeInTheDocument();

    // Fresh repository from the same storage proves save/reload across instances.
    const reloaded = createLocalRepositories({
      storage,
      today: FIXED_TODAY,
      now: () => new Date('2026-12-19T07:00:00.000Z'),
    });
    expect(await reloaded.settings.get()).toMatchObject({
      alertPhone: '0500000009',
      ownerAlertNumber: '0500000009',
      alertPhoneConfigured: true,
      iban: 'SA0000000000000000000000',
    });
  });

  it('never saves the ownerPhone fallback as a configured alert number', async () => {
    const storage = new MemoryStorage();
    const seed = createSeedData(FIXED_TODAY);
    seed.settings.ownerPhone = seed.settings.whatsappNumber;
    seed.settings.ownerAlertNumber = seed.settings.whatsappNumber;
    seed.settings.alertPhone = seed.settings.whatsappNumber;
    seed.settings.alertPhoneConfigured = false;
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ schemaVersion: 1, seedDate: FIXED_TODAY, ...seed }),
    );
    const { repositories, user } = renderApp('/settings', storage);
    await screen.findByRole('heading', { name: 'الإعدادات', level: 1 });

    const alertInput = await screen.findByLabelText(/رقم جوال تنبيهات المالك/);
    expect(alertInput).toHaveValue('');
    expect(await screen.findByText(/لا يوجد رقم مخصص لتنبيهات المالك/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/اسم المنشأة/), {
      target: { value: 'صاحي للشقق المحدث' },
    });
    await user.click(screen.getByRole('button', { name: 'حفظ الإعدادات' }));
    await waitFor(async () => {
      const saved = await repositories.settings.get();
      expect(saved).toMatchObject({
        stayName: 'صاحي للشقق المحدث',
        ownerPhone: seed.settings.whatsappNumber,
        ownerAlertNumber: seed.settings.whatsappNumber,
        alertPhone: '',
        alertPhoneConfigured: false,
      });
    });
  });
});

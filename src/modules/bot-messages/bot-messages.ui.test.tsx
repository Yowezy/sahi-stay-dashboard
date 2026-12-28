import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { STORAGE_KEY } from '../../data/local/LocalDatabase';
import { createSeedData } from '../../data/seed';
import { MemoryStorage } from '../../test/memoryStorage';
import { FIXED_TODAY, renderApp } from '../../test/renderApp';

describe('Bot messages page', () => {
  it('renders live stay previews, requires variables and saves/resets templates', async () => {
    const { repositories } = renderApp('/bot-messages');
    await screen.findByRole('heading', { name: 'رسائل البوت', level: 1 });

    const list = await screen.findByRole('list', { name: 'قائمة رسائل البوت' });
    const preview = await screen.findByRole('group', { name: 'معاينة رسالة واتساب' });
    const textarea = document.getElementById('bot-template') as HTMLTextAreaElement;
    expect(textarea).toBeTruthy();
    expect(document.querySelector('.bot-editor-key')).toBeNull();
    expect(screen.queryByRole('button', { name: 'استعادة الافتراضي' })).not.toBeInTheDocument();

    await waitFor(() => {
      expect(preview).toHaveTextContent('وش حاب نساعدك فيه');
    });
    expect(preview).not.toHaveTextContent('{{');

    // Select booking_received and verify the preview uses the live booking/apartment.
    const seedBooking = (await repositories.bookings.list()).find(
      (item) => item.guestName === 'خالد الشمري',
    )!;
    fireEvent.click(
      within(list).getByRole('button', { name: /طلب الحجز/ }),
    );
    await waitFor(() => {
      expect(preview).toHaveTextContent('شقة الياسمين');
      expect(preview).toHaveTextContent(seedBooking.reference);
      expect(preview).toHaveTextContent('840 ر.س');
      expect(preview).toHaveTextContent('آخر موعد لإتمام الدفع');
    });
    expect(preview).not.toHaveTextContent('{{');

    // Payment template requires amount, deadline, and transfer-details variables.
    fireEvent.click(within(list).getByRole('button', { name: /تعليمات الدفع/ }));
    fireEvent.change(textarea, {
      target: { value: 'حجز {{رقم_الحجز}} فقط' },
    });
    expect(screen.getAllByText(/إلزامي وما يمكن حذفه/).length).toBeGreaterThan(0);
    fireEvent.click(within(list).getByRole('button', { name: /طلب الحجز/ }));

    // Removing required variables shows warnings and blocks saving.
    const requiredWarning = /متغير \{\{رقم_الحجز\}\} إلزامي/;
    fireEvent.change(textarea, { target: { value: 'نص بدون متغيرات' } });
    expect(screen.getAllByText(requiredWarning).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'حفظ' }));
    await waitFor(() => {
      expect(screen.getAllByText(requiredWarning).length).toBeGreaterThan(0);
    });
    expect(
      (await repositories.botMessages.list()).find((item) => item.key === 'booking_received')
        ?.isModified,
    ).toBe(false);

    // booking_received also requires the amount and payment deadline variables.
    fireEvent.change(textarea, { target: { value: 'حجز {{رقم_الحجز}} فقط' } });
    expect(screen.getAllByText(/متغير \{\{المبلغ_المطلوب\}\} إلزامي/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/متغير \{\{مهلة_الدفع\}\} إلزامي/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'حفظ' }));
    await waitFor(async () => {
      expect(
        (await repositories.botMessages.list()).find((item) => item.key === 'booking_received')
          ?.isModified,
      ).toBe(false);
    });

    // A complete template saves and updates the live preview.
    const updatedTemplate =
      'تم استلام حجزك في {{اسم_الشقة}} رقم {{رقم_الحجز}} من {{تاريخ_الوصول}} إلى {{تاريخ_المغادرة}} ({{عدد_الليالي}}) بإجمالي {{المبلغ_الإجمالي}} ر.س. المبلغ المطلوب {{المبلغ_المطلوب}} خلال {{مهلة_الدفع}}.';
    fireEvent.change(textarea, { target: { value: updatedTemplate } });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ' }));
    await waitFor(async () => {
      const message = (await repositories.botMessages.list()).find(
        (item) => item.key === 'booking_received',
      );
      expect(message).toMatchObject({
        template: updatedTemplate,
        isModified: true,
        updatedBy: 'owner',
      });
    });
    await waitFor(() => {
      expect(preview).toHaveTextContent(seedBooking.reference);
      expect(preview).toHaveTextContent('840 ر.س');
    });
    expect(textarea).toHaveValue(updatedTemplate);

    // Resetting restores the default template.
    fireEvent.click(screen.getByRole('button', { name: 'استعادة الافتراضي' }));
    const dialog = await screen.findByRole('alertdialog', {
      name: 'استعادة الرسالة الافتراضية؟',
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'استعادة الافتراضي' }));
    await waitFor(async () => {
      const message = (await repositories.botMessages.list()).find(
        (item) => item.key === 'booking_received',
      );
      expect(message).toMatchObject({ isModified: false, updatedBy: null, updatedAt: null });
      expect(message?.template).toBe(message?.defaultTemplate);
    });
    const resetMessage = (await repositories.botMessages.list()).find(
      (item) => item.key === 'booking_received',
    )!;
    await waitFor(() => {
      expect(textarea).toHaveValue(resetMessage.defaultTemplate);
      expect(screen.queryByRole('button', { name: 'استعادة الافتراضي' })).not.toBeInTheDocument();
    });
  });

  it('shows no location when the preview booking apartment is missing and never falls back to apartments[0]', async () => {
    const storage = new MemoryStorage();
    const seed = createSeedData(FIXED_TODAY);
    seed.apartments[0].locationUrl = 'https://maps.example/first-apartment-only';
    seed.apartments[0].district = 'FIRST-APARTMENT-DISTRICT';
    seed.bookings[0].apartmentId = 'missing-apartment-id';
    seed.bookings[0].apartmentName = 'شقة مفقودة';
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ schemaVersion: 1, seedDate: FIXED_TODAY, ...seed }),
    );
    renderApp('/bot-messages', storage);
    await screen.findByRole('heading', { name: 'رسائل البوت', level: 1 });
    const list = await screen.findByRole('list', { name: 'قائمة رسائل البوت' });
    const preview = await screen.findByRole('group', { name: 'معاينة رسالة واتساب' });
    fireEvent.click(within(list).getByRole('button', { name: /تأكيد الحجز/ }));
    const textarea = document.getElementById('bot-template') as HTMLTextAreaElement;
    fireEvent.change(textarea, {
      target: {
        value: 'حجز {{رقم_الحجز}} — {{اسم_الشقة}} — {{رابط_الموقع}}',
      },
    });
    await waitFor(() => {
      expect(preview).toHaveTextContent('شقة مفقودة');
    });
    expect(preview).not.toHaveTextContent('first-apartment-only');
    expect(preview).not.toHaveTextContent('FIRST-APARTMENT-DISTRICT');
    expect(preview).not.toHaveTextContent('sahi-stay');
  });
});

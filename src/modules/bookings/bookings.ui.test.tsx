import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { createSeedData } from '../../data/seed';
import { STORAGE_KEY } from '../../data/local/LocalDatabase';
import { MemoryStorage } from '../../test/memoryStorage';
import { FIXED_TODAY } from '../../test/renderApp';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/renderApp';

async function seedReference(
  repositories: ReturnType<typeof renderApp>['repositories'],
  guestName: string,
): Promise<{ id: string; reference: string }> {
  const booking = (await repositories.bookings.list()).find(
    (item) => item.guestName === guestName,
  );
  if (!booking) throw new Error(`missing seed booking for ${guestName}`);
  return { id: booking.id, reference: booking.reference };
}

describe('Today page', () => {
  it('starts with needs action, then arrivals/departures/staying, and opens the confirmation queue', async () => {
    const { repositories, user } = renderApp('/today');
    await screen.findByRole('heading', { name: 'اليوم', level: 1 });
    const { reference } = await seedReference(repositories, 'خالد الشمري');
    const needsAction = await screen.findByRole('region', { name: 'يحتاج إجراء' });
    expect(screen.getByRole('region', { name: 'وصول اليوم' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'مغادرة اليوم' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'المقيمون الآن' })).toBeInTheDocument();
    // Needs action comes before arrivals in document order.
    expect(needsAction.compareDocumentPosition(screen.getByRole('region', { name: 'وصول اليوم' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getAllByText(/إشغال الليلة/).length).toBeGreaterThan(0);
    const queueLink = within(needsAction).getByRole('link', { name: /بانتظار التأكيد/ });
    await user.click(queueLink);
    await screen.findByRole('heading', { name: 'بانتظار التأكيد', level: 1 });
    expect(await screen.findByRole('button', { name: new RegExp(`مراجعة إثبات حجز خالد الشمري ${reference}`) })).toBeInTheDocument();
  });

  it.each([
    ['unknown', 'جاري التحقق من حالة واتساب…'],
    ['connecting', 'واتساب بانتظار الربط…'],
    ['pending', 'واتساب بانتظار الربط…'],
  ] as const)('shows %s WhatsApp as checking, never disconnected', async (status, label) => {
    const seed = createSeedData(FIXED_TODAY);
    seed.settings.whatsappStatus = status;
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 1, seedDate: FIXED_TODAY, ...seed }));
    renderApp('/today', storage);
    const needsAction = await screen.findByRole('region', { name: 'يحتاج إجراء' });
    expect(within(needsAction).getByText(label)).toBeInTheDocument();
    expect(within(needsAction).queryByText('واتساب غير متصل')).not.toBeInTheDocument();
  });

  it('shows explicit disconnected WhatsApp as an action item', async () => {
    const seed = createSeedData(FIXED_TODAY);
    seed.settings.whatsappStatus = 'disconnected';
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 1, seedDate: FIXED_TODAY, ...seed }));
    renderApp('/today', storage);
    const needsAction = await screen.findByRole('region', { name: 'يحتاج إجراء' });
    expect(within(needsAction).getByText('واتساب غير متصل')).toBeInTheDocument();
  });

  it('creates a manual booking from a Today modal with validation and a live quote', async () => {
    const { repositories, user } = renderApp('/today');
    await screen.findByRole('heading', { name: 'اليوم', level: 1 });

    await user.click(screen.getByRole('button', { name: 'حجز جديد' }));
    const dialog = await screen.findByRole('dialog', { name: 'حجز جديد' });

    // Empty submission surfaces Arabic field errors and focuses the first field.
    await user.click(within(dialog).getByRole('button', { name: 'حفظ الحجز' }));
    expect(within(dialog).getAllByText(/اسم الضيف مطلوب/).length).toBeGreaterThan(0);
    expect(within(dialog).getAllByText(/رقم جوال الضيف مطلوب/).length).toBeGreaterThan(0);
    expect(
      within(dialog).getAllByText(/تاريخ الوصول مطلوب/).length,
    ).toBeGreaterThan(0);
    expect(document.activeElement?.id).toBe('booking-guestName');

    await user.type(within(dialog).getByLabelText(/اسم الضيف/), 'نورة الحربي');
    await user.type(within(dialog).getByLabelText(/رقم جوال الضيف/), '0551234567');
    await user.selectOptions(within(dialog).getByLabelText(/^الشقة/), 'apt-malqa');
    fireEvent.change(within(dialog).getByLabelText(/تاريخ الوصول/), {
      target: { value: '2026-12-29' },
    });
    fireEvent.change(within(dialog).getByLabelText(/تاريخ المغادرة/), {
      target: { value: '2026-12-31' },
    });

    // 650 SAR/night × 2 nights = 1,300 SAR shown before saving.
    expect(within(dialog).getByText(/الإجمالي/)).toHaveTextContent('1,300 ر.س');
    await user.selectOptions(within(dialog).getByLabelText('المنسق'), 'coord-sara');
    await user.type(within(dialog).getByLabelText('ملاحظات'), 'وصول مبكر');

    await user.click(within(dialog).getByRole('button', { name: 'حفظ الحجز' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'حجز جديد' })).not.toBeInTheDocument();
    });

    const created = (await repositories.bookings.list()).find(
      (item) => item.guestName === 'نورة الحربي',
    );
    expect(created).toMatchObject({
      guestPhone: '0551234567',
      apartmentId: 'apt-malqa',
      apartmentName: 'شقة الملقا الفاخرة',
      coordinatorId: 'coord-sara',
      coordinatorName: 'سارة الحربي',
      checkIn: '2026-12-29',
      checkOut: '2026-12-31',
      nights: 2,
      totalSar: 1300,
      status: 'awaiting-payment',
      paymentStatus: 'unpaid',
      confirmationDelivery: null,
      source: 'manual',
      notes: 'وصول مبكر',
    });
    expect(created?.holdExpiresAt).toBeTruthy();
    expect(created?.reference).toMatch(/^SS-[A-Z0-9]{6}$/);
  });

  it('creates a confirmed manual booking only when explicitly selected', async () => {
    const { repositories, user } = renderApp('/today');
    await screen.findByRole('heading', { name: 'اليوم', level: 1 });
    await user.click(screen.getByRole('button', { name: 'حجز جديد' }));
    const dialog = await screen.findByRole('dialog', { name: 'حجز جديد' });
    const status = within(dialog).getByLabelText(/حالة الحجز عند الإنشاء/);
    expect(status).toHaveValue('awaiting-payment');
    fireEvent.change(within(dialog).getByLabelText(/اسم الضيف/), {
      target: { value: 'ضيف مؤكد يدويًا' },
    });
    fireEvent.change(within(dialog).getByLabelText(/رقم جوال الضيف/), {
      target: { value: '0500000020' },
    });
    fireEvent.change(within(dialog).getByLabelText(/^الشقة/), {
      target: { value: 'apt-malqa' },
    });
    fireEvent.change(within(dialog).getByLabelText(/تاريخ الوصول/), {
      target: { value: '2026-12-29' },
    });
    fireEvent.change(within(dialog).getByLabelText(/تاريخ المغادرة/), {
      target: { value: '2026-12-31' },
    });
    fireEvent.change(status, { target: { value: 'confirmed' } });
    await user.click(within(dialog).getByRole('button', { name: 'حفظ الحجز' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'حجز جديد' })).not.toBeInTheDocument();
    });
    const created = (await repositories.bookings.list()).find(
      (item) => item.guestName === 'ضيف مؤكد يدويًا',
    );
    expect(created).toMatchObject({
      status: 'confirmed',
      paymentStatus: 'paid',
      holdExpiresAt: null,
      confirmationDelivery: 'sent',
      source: 'manual',
    });
  });

  it('rejects blocked apartment dates in the booking modal', async () => {
    renderApp('/today');
    await screen.findByRole('heading', { name: 'اليوم', level: 1 });

    fireEvent.click(screen.getByRole('button', { name: 'حجز جديد' }));
    const dialog = await screen.findByRole('dialog', { name: 'حجز جديد' });
    fireEvent.change(within(dialog).getByLabelText(/اسم الضيف/), {
      target: { value: 'ضيف تجريبي' },
    });
    fireEvent.change(within(dialog).getByLabelText(/رقم جوال الضيف/), {
      target: { value: '0551234567' },
    });
    fireEvent.change(within(dialog).getByLabelText(/^الشقة/), {
      target: { value: 'apt-narjis' },
    });
    fireEvent.change(within(dialog).getByLabelText(/تاريخ الوصول/), {
      target: { value: '2026-12-23' },
    });
    fireEvent.change(within(dialog).getByLabelText(/تاريخ المغادرة/), {
      target: { value: '2026-12-25' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ الحجز' }));

    expect((await within(dialog).findAllByText(/مغلقة/)).length).toBeGreaterThan(0);
    expect(screen.getByRole('dialog', { name: 'حجز جديد' })).toBeInTheDocument();
  });
});

describe('Bookings page', () => {
  it('searches, filters, opens payment proofs, confirms and cancels bookings', async () => {
    const { repositories, user } = renderApp('/bookings');
    await screen.findByRole('heading', { name: 'الحجوزات', level: 1 });
    const table = await screen.findByRole('table', { name: 'جدول الحجوزات' });
    expect(within(table).getByText('خالد الشمري')).toBeInTheDocument();
    expect(within(table).getByText('منى العبدالله')).toBeInTheDocument();

    const search = screen.getByPlaceholderText('اسم الضيف، الجوال، رقم الحجز، الشقة...');
    await user.type(search, 'خالد');
    await waitFor(() => {
      expect(within(table).queryByText('منى العبدالله')).not.toBeInTheDocument();
    });
    expect(within(table).getByText('خالد الشمري')).toBeInTheDocument();

    const { id, reference } = await seedReference(repositories, 'خالد الشمري');
    expect(within(table).getByText('وصل — بانتظار المراجعة')).toBeInTheDocument();
    await user.click(within(table).getByRole('button', { name: new RegExp(`تفاصيل حجز خالد الشمري ${reference}`) }));
    const drawer = await screen.findByRole('dialog', { name: /خالد الشمري/ });
    const proofImg = await within(drawer).findByAltText(`إثبات تحويل الحجز ${reference}`);
    expect(proofImg).toHaveAttribute('src', '/proofs/mock-transfer.svg');
    fireEvent.click(within(drawer).getByRole('button', { name: `تأكيد الحجز ${reference}` }));
    await waitFor(async () => {
      expect((await repositories.bookings.get(id))?.status).toBe('confirmed');
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(within(table).getByRole('button', { name: new RegExp(`تفاصيل حجز خالد الشمري ${reference}`) }));
    const drawer2 = await screen.findByRole('dialog', { name: /خالد الشمري/ });
    fireEvent.click(within(drawer2).getByRole('button', { name: `إلغاء الحجز ${reference}` }));
    const dialog = await screen.findByRole('alertdialog', { name: 'إلغاء الحجز؟' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'إلغاء الحجز' }));
    await waitFor(async () => {
      expect((await repositories.bookings.get(id))?.status).toBe('cancelled');
    });
    await user.click(screen.getByRole('button', { name: 'ملغي' }));
    await waitFor(() => {
      const cancelledRow = within(screen.getByRole('table', { name: 'جدول الحجوزات' })).getByText(reference).closest('tr')!;
      expect(within(cancelledRow).getAllByText('ملغي')).toHaveLength(1);
      const actionsCell = cancelledRow.querySelector<HTMLElement>('td[data-label="الإجراءات"]');
      expect(actionsCell).not.toBeNull();
      expect(within(actionsCell as HTMLElement).queryByText('ملغي')).not.toBeInTheDocument();
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    // Status filter shows only cancelled bookings and clear filters resets everything.
    await user.clear(search);
    await waitFor(() => expect(search).toHaveValue(''));
    await user.click(screen.getByRole('button', { name: 'مؤكد' }));
    await waitFor(() => {
      const currentTable = screen.getByRole('table', { name: 'جدول الحجوزات' });
      expect(within(currentTable).getByText('منى العبدالله')).toBeInTheDocument();
      expect(within(currentTable).queryByText('خالد الشمري')).not.toBeInTheDocument();
      expect(within(currentTable).queryByText('لطيفة الغامدي')).not.toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'مسح الفلاتر' }));
    await waitFor(() => {
      const currentTable = screen.getByRole('table', { name: 'جدول الحجوزات' });
      expect(within(currentTable).getByText('منى العبدالله')).toBeInTheDocument();
    });
  });

  it('shows expired separately from cancelled, payment/delivery state, and owner resend confirmation', async () => {
    const storage = new MemoryStorage();
    const seed = createSeedData(FIXED_TODAY);
    const confirmed = seed.bookings.find((item) => item.status === 'confirmed')!;
    confirmed.confirmationDelivery = 'pending';
    const expired = {
      ...confirmed,
      id: 'booking-expired',
      reference: 'SS-EXP123',
      guestName: 'ضيف منتهي',
      status: 'expired' as const,
      paymentStatus: 'unpaid' as const,
      holdExpiresAt: null,
      confirmationDelivery: null,
      createdAt: '2026-12-18T08:00:00.000Z',
      updatedAt: '2026-12-18T08:00:00.000Z',
    };
    seed.bookings.push(expired);
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ schemaVersion: 1, seedDate: FIXED_TODAY, ...seed }),
    );
    const { repositories, user } = renderApp('/bookings', storage);
    await screen.findByRole('heading', { name: 'الحجوزات', level: 1 });
    const table = await screen.findByRole('table', { name: 'جدول الحجوزات' });
    expect(within(table).queryByText('SS-EXP123')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'منتهي' }));
    await waitFor(() => {
      const currentTable = screen.getByRole('table', { name: 'جدول الحجوزات' });
      const expiredRow = within(currentTable).getByText('SS-EXP123').closest('tr')!;
      expect(within(expiredRow).getByText('منتهي')).toBeInTheDocument();
      expect(within(expiredRow).queryByText('ملغي')).not.toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'مسح الفلاتر' }));
    await waitFor(async () => {
      const currentTable = screen.getByRole('table', { name: 'جدول الحجوزات' });
      expect(within(currentTable).getByText('منى العبدالله')).toBeInTheDocument();
    });

    const currentTable = screen.getByRole('table', { name: 'جدول الحجوزات' });
    const confirmedRow = within(currentTable).getByText('منى العبدالله').closest('tr')!;
    expect(within(confirmedRow).queryByText('الدفع: مدفوع')).not.toBeInTheDocument();
    expect(within(confirmedRow).getByText('التأكيد قيد الإرسال')).toBeInTheDocument();
    await user.click(within(confirmedRow).getByRole('button', { name: new RegExp(`تفاصيل حجز منى العبدالله ${confirmed.reference}`) }));
    const drawer = await screen.findByRole('dialog', { name: /منى العبدالله/ });
    await user.click(within(drawer).getByRole('button', { name: 'إعادة إرسال التأكيد' }));
    await waitFor(async () => {
      const saved = (await repositories.bookings.get(confirmed.id))!;
      expect(saved.confirmationDelivery).toBe('sent');
    });
    await user.click(within(drawer).getByRole('button', { name: 'إغلاق تفاصيل الحجز' }));
    await waitFor(() => {
      const refreshed = screen.getByRole('table', { name: 'جدول الحجوزات' });
      const refreshedRow = within(refreshed).getByText(confirmed.reference).closest('tr')!;
      expect(within(refreshedRow).queryByText('تم إرسال التأكيد')).not.toBeInTheDocument();
      expect(within(refreshedRow).queryByText('الدفع: مدفوع')).not.toBeInTheDocument();
    });
    const waitingRow = within(screen.getByRole('table', { name: 'جدول الحجوزات' })).getByText('خالد الشمري').closest('tr')!;
    expect(within(waitingRow).getByText('بانتظار التأكيد')).toBeInTheDocument();
    expect(within(waitingRow).queryByText(/ينتهي التثبيت/)).not.toBeInTheDocument();
  });

  it('shows only actionable delivery states with one status per row', async () => {
    const storage = new MemoryStorage();
    const seed = createSeedData(FIXED_TODAY);
    const base = seed.bookings.find((item) => item.status === 'confirmed')!;
    base.guestName = 'حجز مرسل';
    base.reference = 'SS-SENT01';
    base.confirmationDelivery = 'sent';
    const extra = [
      { suffix: 'PEND01', name: 'حجز قيد الإرسال', delivery: 'pending' as const },
      { suffix: 'FAIL01', name: 'حجز فشل الإرسال', delivery: 'failed' as const },
      { suffix: 'NONE01', name: 'حجز لم يرسل', delivery: 'not_sent' as const },
    ].map((item, index) => ({
      ...base,
      id: `booking-${item.suffix.toLowerCase()}`,
      reference: `SS-${item.suffix}`,
      guestName: item.name,
      guestPhone: `05000010${index + 1}`,
      confirmationDelivery: item.delivery,
    }));
    seed.bookings.push(
      ...extra,
      {
        ...base,
        id: 'booking-claimed',
        reference: 'SS-CLAIM1',
        guestName: 'حجز إثباته قيد المراجعة',
        status: 'awaiting-payment' as const,
        paymentStatus: 'claimed' as const,
        confirmationDelivery: null,
        holdExpiresAt: '2026-12-24T13:08:00.000Z',
      },
      {
        ...base,
        id: 'booking-cancelled-paid',
        reference: 'SS-CANC01',
        guestName: 'حجز ملغي بعد التأكيد',
        status: 'cancelled' as const,
        paymentStatus: 'paid' as const,
        confirmationDelivery: 'not_sent' as const,
      },
      {
        ...base,
        id: 'booking-cancelled-unpaid',
        reference: 'SS-CANC02',
        guestName: 'حجز ملغي قبل الدفع',
        status: 'cancelled' as const,
        paymentStatus: 'unpaid' as const,
        confirmationDelivery: 'not_sent' as const,
      },
    );
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ schemaVersion: 1, seedDate: FIXED_TODAY, ...seed }),
    );
    const { user } = renderApp('/bookings?chip=all', storage);
    await screen.findByRole('heading', { name: 'الحجوزات', level: 1 });
    const table = await screen.findByRole('table', { name: 'جدول الحجوزات' });
    void user;

    const row = (name: string) => within(table).getByText(name).closest('tr')!;
    expect(within(row('حجز مرسل')).queryByText('تم إرسال التأكيد')).not.toBeInTheDocument();
    expect(within(row('حجز مرسل')).queryByText('الدفع: مدفوع')).not.toBeInTheDocument();
    expect(within(row('حجز مرسل')).queryByText('لم يُرسل التأكيد')).not.toBeInTheDocument();
    expect(within(row('حجز قيد الإرسال')).getByText('التأكيد قيد الإرسال')).toBeInTheDocument();
    expect(within(row('حجز فشل الإرسال')).getByText('فشل إرسال التأكيد')).toBeInTheDocument();
    expect(within(row('حجز لم يرسل')).getByText('لم يُرسل التأكيد')).toBeInTheDocument();
    const claimedRow = row('حجز إثباته قيد المراجعة');
    expect(within(claimedRow).getByText('بانتظار التأكيد')).toBeInTheDocument();
    expect(within(claimedRow).queryByText('بانتظار الدفع')).not.toBeInTheDocument();
    expect(within(claimedRow).queryByText(/بانتظار مراجعة الدفع/)).not.toBeInTheDocument();
    expect(within(claimedRow).queryByText(/ينتهي التثبيت/)).not.toBeInTheDocument();
    for (const name of ['حجز ملغي بعد التأكيد', 'حجز ملغي قبل الدفع']) {
      const cancelledRow = row(name);
      expect(within(cancelledRow).getAllByText('ملغي')).toHaveLength(1);
      expect(within(cancelledRow).queryByText(/الدفع:/)).not.toBeInTheDocument();
      expect(within(cancelledRow).queryByText('لم يُرسل التأكيد')).not.toBeInTheDocument();
    }
    for (const bookingRow of table.querySelectorAll('tr')) {
      const statusCell = bookingRow.querySelector<HTMLElement>('td[data-label="الحالة"]');
      if (!statusCell) continue;
      expect(within(statusCell).getAllByText(/^(مؤكد|ملغي|منتهي|بانتظار الدفع|بانتظار التأكيد)$/)).toHaveLength(1);
    }
  });
});

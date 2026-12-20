import { fireEvent, screen, waitFor, within } from '@testing-library/react';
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
  it('shows arrivals, departures, staying guests and awaiting payments, then confirms a payment', async () => {
    const { repositories } = renderApp('/today');
    const heading = await screen.findByRole('heading', { name: 'اليوم', level: 1 });
    expect(heading).toBeInTheDocument();

    const { id, reference } = await seedReference(repositories, 'خالد الشمري');
    const confirmButtons = await screen.findAllByRole('button', {
      name: `تأكيد دفع الحجز ${reference}`,
    });

    // Arrivals, departures, staying and awaiting sections are all present.
    expect(screen.getByRole('region', { name: 'وصول اليوم' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'مغادرة اليوم' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'المقيمون الآن' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'بانتظار الدفع' })).toBeInTheDocument();
    expect(screen.getByText('منى العبدالله')).toBeInTheDocument();
    expect(screen.getByText('فهد الدوسري')).toBeInTheDocument();

    fireEvent.click(confirmButtons[0]!);
    await waitFor(async () => {
      expect((await repositories.bookings.get(id))?.status).toBe('confirmed');
    });
    await waitFor(() => {
      expect(
        screen.queryAllByRole('button', { name: `تأكيد دفع الحجز ${reference}` }),
      ).toHaveLength(0);
    });
  });

  it('creates a manual booking from a Today modal with validation and a live quote', async () => {
    const { repositories, user } = renderApp('/today');
    await screen.findByRole('heading', { name: 'اليوم', level: 1 });

    await user.click(screen.getByRole('button', { name: 'حجز جديد' }));
    const dialog = await screen.findByRole('dialog', { name: 'حجز جديد' });

    // Empty submission surfaces Arabic field errors and focuses the first field.
    await user.click(within(dialog).getByRole('button', { name: 'حفظ الحجز' }));
    expect(within(dialog).getAllByText('اسم الضيف مطلوب.').length).toBeGreaterThan(0);
    expect(within(dialog).getAllByText('رقم جوال الضيف مطلوب.').length).toBeGreaterThan(0);
    expect(
      within(dialog).getAllByText('تاريخ الوصول مطلوب بصيغة صحيحة.').length,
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
      source: 'manual',
      notes: 'وصول مبكر',
    });
    expect(created?.reference).toMatch(/^SS-[A-Z0-9]{6}$/);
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
    const proofLink = within(table).getByRole('link', {
      name: `عرض إثبات دفع الحجز ${reference}`,
    });
    expect(proofLink).toHaveAttribute('href', '/proofs/mock-transfer.svg');
    expect(proofLink.querySelector('img')).toHaveAttribute('alt', `إثبات تحويل الحجز ${reference}`);

    const confirmButton = within(table).getByRole('button', {
      name: `تأكيد الحجز ${reference}`,
    });
    fireEvent.click(confirmButton);
    await waitFor(async () => {
      expect((await repositories.bookings.get(id))?.status).toBe('confirmed');
    });

    const cancelButton = await within(table).findByRole('button', {
      name: `إلغاء الحجز ${reference}`,
    });
    fireEvent.click(cancelButton);
    const dialog = await screen.findByRole('alertdialog', { name: 'إلغاء الحجز؟' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'إلغاء الحجز' }));
    await waitFor(async () => {
      expect((await repositories.bookings.get(id))?.status).toBe('cancelled');
    });
    await waitFor(() => {
      expect(
        within(table).queryByRole('button', { name: `تأكيد الحجز ${reference}` }),
      ).not.toBeInTheDocument();
      expect(
        within(table).queryByRole('button', { name: `إلغاء الحجز ${reference}` }),
      ).not.toBeInTheDocument();
    });

    // Status filter shows only cancelled bookings and clear filters resets everything.
    await user.clear(search);
    await waitFor(() => expect(search).toHaveValue(''));
    await user.selectOptions(screen.getByLabelText('الحالة'), 'confirmed');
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
});

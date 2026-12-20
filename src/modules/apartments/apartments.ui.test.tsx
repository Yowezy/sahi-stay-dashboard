import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/renderApp';

describe('Apartments page', () => {
  it('lists apartments with nightly prices and lets the owner create, schedule and delete one', async () => {
    const { repositories, user } = renderApp('/apartments');
    await screen.findByRole('heading', { name: 'الشقق', level: 1 });

    const yasmin = await screen.findByRole('article', { name: 'شقة الياسمين' });
    expect(within(yasmin).getByText('420 ر.س / ليلة')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'فتح موقع شقة الياسمين على الخريطة' }),
    ).toHaveAttribute('href', expect.stringContaining('https://maps.google.com/'));
    expect(screen.getAllByRole('article')).toHaveLength(5);

    await user.click(screen.getByRole('button', { name: 'شقة جديدة' }));
    const dialog = await screen.findByRole('dialog', { name: 'شقة جديدة' });

    // Empty submit shows validation errors and focuses the name field.
    await user.click(within(dialog).getByRole('button', { name: 'إضافة الشقة' }));
    expect(within(dialog).getAllByText('اسم الشقة مطلوب.').length).toBeGreaterThan(0);
    expect(within(dialog).getAllByText('رابط موقع الشقة مطلوب.').length).toBeGreaterThan(0);
    expect(within(dialog).getAllByText('سعر الليلة مطلوب.').length).toBeGreaterThan(0);
    expect(document.activeElement?.id).toBe('apartment-name');

    // A non-Google link is rejected.
    fireEvent.change(within(dialog).getByLabelText(/اسم الشقة/), {
      target: { value: 'شقة النخيل' },
    });
    fireEvent.change(within(dialog).getByLabelText(/الحي/), {
      target: { value: 'حي النخيل' },
    });
    fireEvent.change(within(dialog).getByLabelText(/رابط الموقع/), {
      target: { value: 'https://example.com/not-maps' },
    });
    fireEvent.change(within(dialog).getByLabelText(/سعر الليلة/), {
      target: { value: '450' },
    });
    await user.click(within(dialog).getByRole('button', { name: 'إضافة الشقة' }));
    expect(
      (await within(dialog).findAllByText(/رابط خرائط Google/)).length,
    ).toBeGreaterThan(0);

    fireEvent.change(within(dialog).getByLabelText(/رابط الموقع/), {
      target: { value: 'https://maps.google.com/?q=nakhil' },
    });

    // Block an upcoming night inside the 30-day calendar editor.
    const availableNight = within(dialog).getByRole('button', {
      name: /25 ديسمبر 2026 — متاح/,
    });
    fireEvent.click(availableNight);
    expect(
      within(dialog).getByRole('button', { name: /25 ديسمبر 2026 — مغلق/ }),
    ).toHaveAttribute('aria-pressed', 'true');

    await user.click(within(dialog).getByRole('button', { name: 'إضافة الشقة' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'شقة جديدة' })).not.toBeInTheDocument();
    });

    const created = (await repositories.apartments.list()).find(
      (item) => item.name === 'شقة النخيل',
    );
    expect(created).toMatchObject({
      city: 'الرياض',
      district: 'حي النخيل',
      locationUrl: 'https://maps.google.com/?q=nakhil',
      pricePerNightSar: 450,
      blockedDates: ['2026-12-25'],
    });
    const newCard = await screen.findByRole('article', { name: 'شقة النخيل' });
    expect(within(newCard).getByText('450 ر.س / ليلة')).toBeInTheDocument();

    // Deleting an apartment with upcoming active bookings is blocked with a calm message.
    fireEvent.click(screen.getByRole('button', { name: 'حذف شقة الياسمين' }));
    const guardDialog = await screen.findByRole('alertdialog', { name: 'حذف الشقة؟' });
    fireEvent.click(within(guardDialog).getByRole('button', { name: 'حذف الشقة' }));
    expect((await within(guardDialog).findAllByText(/حجوزات قادمة نشطة/)).length).toBeGreaterThan(0);
    expect((await repositories.apartments.list()).some((item) => item.id === 'apt-yasmin')).toBe(
      true,
    );
    fireEvent.click(within(guardDialog).getByRole('button', { name: 'تراجع' }));

    // The newly created apartment has no bookings, so it deletes cleanly.
    fireEvent.click(screen.getByRole('button', { name: 'حذف شقة النخيل' }));
    const deleteDialog = await screen.findByRole('alertdialog', { name: 'حذف الشقة؟' });
    fireEvent.click(within(deleteDialog).getByRole('button', { name: 'حذف الشقة' }));
    await waitFor(async () => {
      expect(
        (await repositories.apartments.list()).some((item) => item.name === 'شقة النخيل'),
      ).toBe(false);
    });
    await waitFor(() => {
      expect(screen.queryByRole('article', { name: 'شقة النخيل' })).not.toBeInTheDocument();
    });
  });

  it('edits an apartment price and keeps its existing bookings visible in the calendar', async () => {
    const { repositories, user } = renderApp('/apartments');
    await screen.findByRole('heading', { name: 'الشقق', level: 1 });

    fireEvent.click(await screen.findByRole('button', { name: 'تعديل شقة الياسمين' }));
    const dialog = await screen.findByRole('dialog', { name: 'تعديل الشقة' });
    const price = within(dialog).getByLabelText(/سعر الليلة/);
    expect(price).toHaveValue(420);
    fireEvent.change(price, { target: { value: '430' } });
    await user.click(within(dialog).getByRole('button', { name: 'حفظ التعديلات' }));

    await waitFor(async () => {
      expect(
        (await repositories.apartments.list()).find((item) => item.id === 'apt-yasmin')
          ?.pricePerNightSar,
      ).toBe(430);
    });
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'تعديل الشقة' })).not.toBeInTheDocument();
    });
    expect(
      await screen.findByRole('article', { name: 'شقة الياسمين' }),
    ).toHaveTextContent('430 ر.س / ليلة');
  });
});

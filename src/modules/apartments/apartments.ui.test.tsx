import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/renderApp';

describe('Apartments page', () => {
  it('lists apartments with nightly prices and lets the owner create, schedule and delete one', async () => {
    const { repositories, user } = renderApp('/apartments');
    await screen.findByRole('heading', { name: 'الشقق', level: 1 });

    const yasmin = (await screen.findByRole('heading', { name: 'شقة الياسمين' })).closest('li')!;
    expect(within(yasmin).getByText('420 ر.س / ليلة')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'فتح موقع شقة الياسمين على الخريطة' }),
    ).toHaveAttribute('href', expect.stringContaining('https://maps.google.com/'));
    expect(within(screen.getByRole('list', { name: 'قائمة الشقق' })).getAllByRole('heading', { level: 2 })).toHaveLength(5);

    await user.click(screen.getByRole('button', { name: 'شقة جديدة' }));
    const dialog = await screen.findByRole('dialog', { name: 'شقة جديدة' });

    // Empty submit shows validation errors and focuses the name field.
    await user.click(within(dialog).getByRole('button', { name: 'إضافة الشقة' }));
    expect(within(dialog).getAllByText(/اسم الشقة مطلوب/).length).toBeGreaterThan(0);
    expect(within(dialog).queryByText(/رابط موقع الشقة مطلوب/)).not.toBeInTheDocument();
    expect(within(dialog).getAllByText(/سعر الليلة مطلوب/).length).toBeGreaterThan(0);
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
    const newCard = (await screen.findByRole('heading', { name: 'شقة النخيل' })).closest('li')!;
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
      (await screen.findByRole('heading', { name: 'شقة الياسمين' })).closest('li')!,
    ).toHaveTextContent('430 ر.س / ليلة');
  });

  it('creates, reloads, edits and clears apartment entry details without showing them on cards', async () => {
    const { repositories, user } = renderApp('/apartments');
    await screen.findByRole('heading', { name: 'الشقق', level: 1 });

    await user.click(screen.getByRole('button', { name: 'شقة جديدة' }));
    const dialog = await screen.findByRole('dialog', { name: 'شقة جديدة' });
    expect(
      within(dialog).getByText('تُرسل تفاصيل الدخول للضيف بعد تأكيد الحجز فقط.'),
    ).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText(/اسم الشقة/), {
      target: { value: 'شقة الدخول' },
    });
    fireEvent.change(within(dialog).getByLabelText(/الحي/), {
      target: { value: 'حي الاختبار' },
    });
    fireEvent.change(within(dialog).getByLabelText(/رابط الموقع/), {
      target: { value: 'https://maps.google.com/?q=entry-test' },
    });
    fireEvent.change(within(dialog).getByLabelText(/سعر الليلة/), {
      target: { value: '450' },
    });
    fireEvent.change(within(dialog).getByLabelText('رقم الوحدة'), {
      target: { value: '  TEST-ONLY-UNIT-101  ' },
    });
    fireEvent.change(within(dialog).getByLabelText('المبنى أو الدور'), {
      target: { value: '  TEST-ONLY-BUILDING / الدور 2  ' },
    });
    fireEvent.change(within(dialog).getByLabelText('طريقة الدخول'), {
      target: { value: '  TEST-ONLY-METHOD بجانب الباب  ' },
    });
    fireEvent.change(within(dialog).getByLabelText('رمز الدخول'), {
      target: { value: '  TEST-ONLY-CODE-0000  ' },
    });
    fireEvent.change(within(dialog).getByLabelText('الموقف'), {
      target: { value: '  TEST-ONLY-PARKING 7  ' },
    });
    fireEvent.change(within(dialog).getByLabelText('اسم شبكة الواي فاي'), {
      target: { value: '  TEST-ONLY-WIFI  ' },
    });
    fireEvent.change(within(dialog).getByLabelText('كلمة مرور الواي فاي'), {
      target: { value: '  TEST-ONLY-PASS-0000  ' },
    });
    fireEvent.change(within(dialog).getByLabelText('تعليمات إضافية'), {
      target: { value: '  TEST-ONLY-EXTRA\nسطر ثاني  ' },
    });

    await user.click(within(dialog).getByRole('button', { name: 'إضافة الشقة' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'شقة جديدة' })).not.toBeInTheDocument();
    });

    const created = (await repositories.apartments.list()).find(
      (item) => item.name === 'شقة الدخول',
    );
    expect(created).toMatchObject({
      unitNumber: 'TEST-ONLY-UNIT-101',
      buildingOrFloor: 'TEST-ONLY-BUILDING / الدور 2',
      entryMethod: 'TEST-ONLY-METHOD بجانب الباب',
      accessCode: 'TEST-ONLY-CODE-0000',
      parkingInstructions: 'TEST-ONLY-PARKING 7',
      wifiNetworkName: 'TEST-ONLY-WIFI',
      wifiPassword: 'TEST-ONLY-PASS-0000',
      additionalEntryInstructions: 'TEST-ONLY-EXTRA\nسطر ثاني',
    });

    const card = (await screen.findByRole('heading', { name: 'شقة الدخول' })).closest('li')!;
    expect(card).not.toHaveTextContent('TEST-ONLY-CODE-0000');
    expect(card).not.toHaveTextContent('TEST-ONLY-PASS-0000');

    // Edit reloads saved values, then clears two fields while keeping the rest.
    fireEvent.click(screen.getByRole('button', { name: 'تعديل شقة الدخول' }));
    const editDialog = await screen.findByRole('dialog', { name: 'تعديل الشقة' });
    expect(within(editDialog).getByLabelText('رقم الوحدة')).toHaveValue('TEST-ONLY-UNIT-101');
    expect(within(editDialog).getByLabelText('رمز الدخول')).toHaveValue('TEST-ONLY-CODE-0000');
    expect(within(editDialog).getByLabelText('كلمة مرور الواي فاي')).toHaveValue(
      'TEST-ONLY-PASS-0000',
    );
    fireEvent.change(within(editDialog).getByLabelText('رمز الدخول'), {
      target: { value: '   ' },
    });
    fireEvent.change(within(editDialog).getByLabelText('كلمة مرور الواي فاي'), {
      target: { value: '' },
    });
    await user.click(within(editDialog).getByRole('button', { name: 'حفظ التعديلات' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'تعديل الشقة' })).not.toBeInTheDocument();
    });
    const updated = (await repositories.apartments.list()).find(
      (item) => item.id === created?.id,
    );
    expect(updated).toMatchObject({
      unitNumber: 'TEST-ONLY-UNIT-101',
      buildingOrFloor: 'TEST-ONLY-BUILDING / الدور 2',
      accessCode: '',
      wifiPassword: '',
      wifiNetworkName: 'TEST-ONLY-WIFI',
    });

    // Reopening shows the cleared fields empty and unrelated screens never display values.
    fireEvent.click(screen.getByRole('button', { name: 'تعديل شقة الدخول' }));
    const reopened = await screen.findByRole('dialog', { name: 'تعديل الشقة' });
    expect(within(reopened).getByLabelText('رمز الدخول')).toHaveValue('');
    expect(within(reopened).getByLabelText('كلمة مرور الواي فاي')).toHaveValue('');
    expect(screen.queryByText('TEST-ONLY-CODE-0000')).not.toBeInTheDocument();
    expect(screen.queryByText('TEST-ONLY-PASS-0000')).not.toBeInTheDocument();
    await user.click(within(reopened).getByRole('button', { name: 'إلغاء' }));
  });

  it('validates coordinates and only shows a pin link for a complete in-range pair', async () => {
    const { repositories, user } = renderApp('/apartments');
    await screen.findByRole('heading', { name: 'الشقق', level: 1 });
    await user.click(screen.getByRole('button', { name: 'شقة جديدة' }));
    const dialog = await screen.findByRole('dialog', { name: 'شقة جديدة' });

    expect(within(dialog).queryByTestId('apartment-pin-preview')).not.toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/اسم الشقة/), {
      target: { value: 'شقة الدبوس' },
    });
    fireEvent.change(within(dialog).getByLabelText(/رابط الموقع/), {
      target: { value: 'https://maps.google.com/?q=pin-test' },
    });
    fireEvent.change(within(dialog).getByLabelText(/سعر الليلة/), {
      target: { value: '300' },
    });
    fireEvent.change(within(dialog).getByLabelText(/خط العرض/), {
      target: { value: '12.3456' },
    });
    fireEvent.change(within(dialog).getByLabelText(/خط الطول/), {
      target: { value: '45.6789' },
    });
    const preview = within(dialog).getByTestId('apartment-pin-preview');
    expect(within(preview).getByRole('link', { name: /فتح دبوس/ })).toHaveAttribute(
      'href',
      'https://maps.google.com/?q=12.3456,45.6789',
    );

    fireEvent.change(within(dialog).getByLabelText(/خط العرض/), {
      target: { value: '91' },
    });
    expect(within(dialog).queryByTestId('apartment-pin-preview')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'إضافة الشقة' }));
    expect((await within(dialog).findAllByText(/خط العرض يجب أن يكون/)).length).toBeGreaterThan(0);
    expect((await repositories.apartments.list()).some((item) => item.name === 'شقة الدبوس')).toBe(
      false,
    );

    fireEvent.change(within(dialog).getByLabelText(/خط العرض/), {
      target: { value: '12.3456' },
    });
    await user.click(within(dialog).getByRole('button', { name: 'إضافة الشقة' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'شقة جديدة' })).not.toBeInTheDocument();
    });
    const created = (await repositories.apartments.list()).find(
      (item) => item.name === 'شقة الدبوس',
    );
    expect(created).toMatchObject({ latitude: 12.3456, longitude: 45.6789 });
    const card = (await screen.findByRole('heading', { name: 'شقة الدبوس' })).closest('li')!;
    expect(within(card).getByRole('link', { name: 'فتح دبوس شقة الدبوس على الخريطة' })).toHaveAttribute(
      'href',
      'https://maps.google.com/?q=12.3456,45.6789',
    );
    expect(
      within(card).queryByRole('link', { name: 'فتح موقع شقة الدبوس على الخريطة' }),
    ).not.toBeInTheDocument();

    // Clearing coordinates removes the pin but keeps the maps text fallback link.
    fireEvent.click(screen.getByRole('button', { name: 'تعديل شقة الدبوس' }));
    const editDialog = await screen.findByRole('dialog', { name: 'تعديل الشقة' });
    fireEvent.change(within(editDialog).getByLabelText(/خط العرض/), { target: { value: '' } });
    fireEvent.change(within(editDialog).getByLabelText(/خط الطول/), { target: { value: '' } });
    expect(within(editDialog).queryByTestId('apartment-pin-preview')).not.toBeInTheDocument();
    await user.click(within(editDialog).getByRole('button', { name: 'حفظ التعديلات' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'تعديل الشقة' })).not.toBeInTheDocument();
    });
    const updated = (await repositories.apartments.list()).find(
      (item) => item.name === 'شقة الدبوس',
    );
    expect(updated).toMatchObject({ latitude: null, longitude: null });
    const updatedCard = (await screen.findByRole('heading', { name: 'شقة الدبوس' })).closest('li')!;
    expect(within(updatedCard).queryByRole('link', { name: 'فتح دبوس شقة الدبوس على الخريطة' })).not.toBeInTheDocument();
    expect(within(updatedCard).getByRole('link', { name: 'فتح موقع شقة الدبوس على الخريطة' })).toBeInTheDocument();
  });

  it('renders only the apartment own pin, own text link, or neither and allows saving without a location', async () => {
    const { repositories, user } = renderApp('/apartments');
    await screen.findByRole('heading', { name: 'الشقق', level: 1 });

    // Text-only apartment: own text link, no pin.
    const yasmin = (await screen.findByRole('heading', { name: 'شقة الياسمين' })).closest('li')!;
    expect(within(yasmin).getByRole('link', { name: 'فتح موقع شقة الياسمين على الخريطة' })).toBeInTheDocument();
    expect(within(yasmin).queryByRole('link', { name: /فتح دبوس/ })).not.toBeInTheDocument();

    // Neither location link nor coordinates: no location link and no fallback.
    await user.click(screen.getByRole('button', { name: 'شقة جديدة' }));
    let dialog = await screen.findByRole('dialog', { name: 'شقة جديدة' });
    expect(within(dialog).getByLabelText(/رابط الموقع/)).not.toBeRequired();
    fireEvent.change(within(dialog).getByLabelText(/اسم الشقة/), {
      target: { value: 'شقة بلا موقع' },
    });
    fireEvent.change(within(dialog).getByLabelText(/سعر الليلة/), {
      target: { value: '300' },
    });
    await user.click(within(dialog).getByRole('button', { name: 'إضافة الشقة' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'شقة جديدة' })).not.toBeInTheDocument();
    });
    const neither = (await screen.findByRole('heading', { name: 'شقة بلا موقع' })).closest('li')!;
    expect(
      within(neither).queryByRole('link', { name: /فتح (موقع|دبوس) شقة بلا موقع على الخريطة/ }),
    ).not.toBeInTheDocument();
    expect(within(neither).queryByText(/maps\./)).not.toBeInTheDocument();

    // Pin-only apartment: valid coordinates render a pin, with no text link and no fallback.
    await user.click(screen.getByRole('button', { name: 'شقة جديدة' }));
    dialog = await screen.findByRole('dialog', { name: 'شقة جديدة' });
    fireEvent.change(within(dialog).getByLabelText(/اسم الشقة/), {
      target: { value: 'شقة دبوس فقط' },
    });
    fireEvent.change(within(dialog).getByLabelText(/سعر الليلة/), {
      target: { value: '320' },
    });
    fireEvent.change(within(dialog).getByLabelText(/خط العرض/), {
      target: { value: '12.3456' },
    });
    fireEvent.change(within(dialog).getByLabelText(/خط الطول/), {
      target: { value: '45.6789' },
    });
    await user.click(within(dialog).getByRole('button', { name: 'إضافة الشقة' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'شقة جديدة' })).not.toBeInTheDocument();
    });
    const pinOnly = (await screen.findByRole('heading', { name: 'شقة دبوس فقط' })).closest('li')!;
    expect(
      within(pinOnly).getByRole('link', { name: 'فتح دبوس شقة دبوس فقط على الخريطة' }),
    ).toHaveAttribute('href', 'https://maps.google.com/?q=12.3456,45.6789');
    expect(
      within(pinOnly).queryByRole('link', { name: 'فتح موقع شقة دبوس فقط على الخريطة' }),
    ).not.toBeInTheDocument();
    expect(
      (await repositories.apartments.list()).find((item) => item.name === 'شقة دبوس فقط'),
    ).toMatchObject({ locationUrl: '', latitude: 12.3456, longitude: 45.6789 });
  });
});

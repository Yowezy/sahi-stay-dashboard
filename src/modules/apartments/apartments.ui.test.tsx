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
    expect(within(dialog).getAllByText(/رابط موقع الشقة مطلوب/).length).toBeGreaterThan(0);
    expect(within(dialog).getAllByText(/سعر الليلة مطلوب/).length).toBeGreaterThan(0);
    expect(document.activeElement?.id).toBe('apartment-name');

    // A non-Google link is rejected.
    fireEvent.change(within(dialog).getByLabelText(/اسم الشقة/), {
      target: { value: 'شقة النخيل' },
    });
    fireEvent.change(within(dialog).getByLabelText(/الحي/), {
      target: { value: 'حي النخيل' },
    });
    fireEvent.change(within(dialog).getByLabelText(/رابط موقع الشقة/), {
      target: { value: 'https://example.com/not-maps' },
    });
    fireEvent.change(within(dialog).getByLabelText(/سعر الليلة/), {
      target: { value: '450' },
    });
    await user.click(within(dialog).getByRole('button', { name: 'إضافة الشقة' }));
    expect(
      (await within(dialog).findAllByText(/رابط خرائط Google/)).length,
    ).toBeGreaterThan(0);

    fireEvent.change(within(dialog).getByLabelText(/رابط موقع الشقة/), {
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
    fireEvent.change(within(dialog).getByLabelText(/رابط موقع الشقة/), {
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
    fireEvent.change(within(dialog).getByLabelText('رمز الدخول'), {
      target: { value: '  TEST-ONLY-CODE-0000  ' },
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
      accessCode: 'TEST-ONLY-CODE-0000',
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

  it('requires the apartment location URL and shows no deleted fields', async () => {
    const { repositories, user } = renderApp('/apartments');
    await screen.findByRole('heading', { name: 'الشقق', level: 1 });
    const yasmin = (await screen.findByRole('heading', { name: 'شقة الياسمين' })).closest('li')!;
    expect(within(yasmin).getByRole('link', { name: 'فتح موقع شقة الياسمين على الخريطة' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'شقة جديدة' }));
    const dialog = await screen.findByRole('dialog', { name: 'شقة جديدة' });
    for (const label of [/خط العرض/, /خط الطول/, /^ملاحظات/, /^الموقف/, /طريقة الدخول/])
      expect(within(dialog).queryByLabelText(label)).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText(/تعليمات إضافية/)).toBeInTheDocument();

    fireEvent.change(within(dialog).getByLabelText(/اسم الشقة/), {
      target: { value: 'شقة الموقع' },
    });
    fireEvent.change(within(dialog).getByLabelText(/سعر الليلة/), {
      target: { value: '300' },
    });
    await user.click(within(dialog).getByRole('button', { name: 'إضافة الشقة' }));
    expect((await within(dialog).findAllByText(/رابط موقع الشقة مطلوب/)).length).toBeGreaterThan(0);
    expect((await repositories.apartments.list()).some((item) => item.name === 'شقة الموقع')).toBe(false);

    fireEvent.change(within(dialog).getByLabelText(/رابط موقع الشقة/), {
      target: { value: 'https://example.com/apt' },
    });
    await user.click(within(dialog).getByRole('button', { name: 'إضافة الشقة' }));
    expect((await within(dialog).findAllByText(/رابط الموقع غير صحيح/)).length).toBeGreaterThan(0);

    fireEvent.change(within(dialog).getByLabelText(/رابط موقع الشقة/), {
      target: { value: 'https://maps.google.com/?q=location-test' },
    });
    await user.click(within(dialog).getByRole('button', { name: 'إضافة الشقة' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'شقة جديدة' })).not.toBeInTheDocument();
    });
    const created = (await repositories.apartments.list()).find((item) => item.name === 'شقة الموقع');
    expect(created?.locationUrl).toBe('https://maps.google.com/?q=location-test');
    for (const key of ['latitude', 'longitude', 'notes', 'parkingInstructions', 'entryMethod'])
      expect(created).not.toHaveProperty(key);
    const card = (await screen.findByRole('heading', { name: 'شقة الموقع' })).closest('li')!;
    expect(within(card).getByRole('link', { name: 'فتح موقع شقة الموقع على الخريطة' })).toHaveAttribute(
      'href',
      'https://maps.google.com/?q=location-test',
    );
  });

  it('uploads an apartment photo inside the add form with preview and remove', async () => {
    const { repositories, user } = renderApp('/apartments');
    await screen.findByRole('heading', { name: 'الشقق', level: 1 });
    await user.click(screen.getByRole('button', { name: 'شقة جديدة' }));
    const dialog = await screen.findByRole('dialog', { name: 'شقة جديدة' });
    expect(within(dialog).getByText(/JPG أو PNG أو WebP/)).toBeInTheDocument();

    const png = new File(
      [Uint8Array.from(atob(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII='),
        (char) => char.charCodeAt(0))],
      'apartment.png', { type: 'image/png' });
    const input = within(dialog).getByLabelText(/صورة الشقة/);
    fireEvent.change(input, { target: { files: [png] } });
    const preview = await within(dialog).findByAltText('معاينة صورة الشقة');
    expect(preview).toHaveAttribute('src', expect.stringContaining('data:image/png;base64,'));

    await user.click(within(dialog).getByRole('button', { name: 'حذف الصورة' }));
    expect(within(dialog).queryByAltText('معاينة صورة الشقة')).not.toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/صورة الشقة/), { target: { files: [png] } });
    await within(dialog).findByAltText('معاينة صورة الشقة');

    fireEvent.change(within(dialog).getByLabelText(/اسم الشقة/), {
      target: { value: 'شقة الصورة' },
    });
    fireEvent.change(within(dialog).getByLabelText(/رابط موقع الشقة/), {
      target: { value: 'https://maps.google.com/?q=photo-test' },
    });
    fireEvent.change(within(dialog).getByLabelText(/سعر الليلة/), {
      target: { value: '350' },
    });
    await user.click(within(dialog).getByRole('button', { name: 'إضافة الشقة' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'شقة جديدة' })).not.toBeInTheDocument();
    });
    const created = (await repositories.apartments.list())
      .find((item) => item.name === 'شقة الصورة');
    expect(created?.photoUrl).toContain('data:image/png;base64,');
    const card = (await screen.findByRole('heading', { name: 'شقة الصورة' })).closest('li')!;
    expect(within(card).getByAltText('صورة شقة الصورة')).toBeInTheDocument();
  });
});

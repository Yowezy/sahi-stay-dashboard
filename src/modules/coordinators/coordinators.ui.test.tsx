import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/renderApp';

describe('Coordinators page', () => {
  it('lists coordinators and lets the owner add an assigned coordinator and delete safely', async () => {
    const { repositories, user } = renderApp('/coordinators');
    await screen.findByRole('heading', { name: 'المنسقون', level: 1 });

    const sara = await screen.findByRole('article', { name: 'سارة الحربي' });
    expect(within(sara).getByRole('link', { name: 'اتصال بالمنسق سارة الحربي' })).toHaveAttribute(
      'href',
      'tel:0551112233',
    );
    expect(within(sara).getByText('منسقة الحجوزات')).toBeInTheDocument();
    expect(within(sara).getByText('شقة الياسمين')).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(within(screen.getByRole('article', { name: 'نورة العتيبي' })).getAllByText('كل الشقق').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'منسق جديد' }));
    const dialog = await screen.findByRole('dialog', { name: 'منسق جديد' });

    await user.click(within(dialog).getByRole('button', { name: 'إضافة المنسق' }));
    expect(within(dialog).getAllByText('اسم المنسق مطلوب.').length).toBeGreaterThan(0);
    expect(within(dialog).getAllByText('رقم جوال المنسق مطلوب.').length).toBeGreaterThan(0);
    expect(within(dialog).getAllByText('الدور مطلوب.').length).toBeGreaterThan(0);

    fireEvent.change(within(dialog).getByLabelText(/اسم المنسق/), {
      target: { value: 'عبدالعزيز الشهري' },
    });
    fireEvent.change(within(dialog).getByLabelText(/رقم الجوال/), {
      target: { value: '123' },
    });
    fireEvent.change(within(dialog).getByLabelText(/الدور/), {
      target: { value: 'منسق ميداني' },
    });
    await user.click(within(dialog).getByRole('button', { name: 'إضافة المنسق' }));
    expect(
      (await within(dialog).findAllByText(/رقم جوال المنسق غير صحيح/)).length,
    ).toBeGreaterThan(0);

    fireEvent.change(within(dialog).getByLabelText(/رقم الجوال/), {
      target: { value: '0556667777' },
    });
    await user.click(within(dialog).getByRole('checkbox', { name: 'إسناد شقة الياسمين' }));
    await user.type(within(dialog).getByLabelText('ملاحظات'), 'مناوب ليلي');
    await user.click(within(dialog).getByRole('button', { name: 'إضافة المنسق' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'منسق جديد' })).not.toBeInTheDocument();
    });
    const created = (await repositories.coordinators.list()).find(
      (item) => item.name === 'عبدالعزيز الشهري',
    );
    expect(created).toMatchObject({
      phone: '0556667777',
      role: 'منسق ميداني',
      apartmentIds: ['apt-yasmin'],
      notes: 'مناوب ليلي',
    });
    expect(
      await screen.findByRole('article', { name: 'عبدالعزيز الشهري' }),
    ).toBeInTheDocument();

    // Seeded coordinator with upcoming active bookings cannot be deleted.
    fireEvent.click(screen.getByRole('button', { name: 'حذف سارة الحربي' }));
    const guardDialog = await screen.findByRole('alertdialog', { name: 'حذف المنسق؟' });
    fireEvent.click(within(guardDialog).getByRole('button', { name: 'حذف المنسق' }));
    await waitFor(() => {
      expect(within(guardDialog).getByRole('alert')).toHaveTextContent(
        /ما يمكن حذف المنسق لأن عليه حجوزات قادمة نشطة/,
      );
    });
    expect((await repositories.coordinators.list()).some((item) => item.id === 'coord-sara')).toBe(
      true,
    );
    fireEvent.click(within(guardDialog).getByRole('button', { name: 'تراجع' }));

    // New coordinator without bookings deletes cleanly.
    fireEvent.click(screen.getByRole('button', { name: 'حذف عبدالعزيز الشهري' }));
    const deleteDialog = await screen.findByRole('alertdialog', { name: 'حذف المنسق؟' });
    fireEvent.click(within(deleteDialog).getByRole('button', { name: 'حذف المنسق' }));
    await waitFor(async () => {
      expect(
        (await repositories.coordinators.list()).some(
          (item) => item.name === 'عبدالعزيز الشهري',
        ),
      ).toBe(false);
    });
    await waitFor(() => {
      expect(
        screen.queryByRole('article', { name: 'عبدالعزيز الشهري' }),
      ).not.toBeInTheDocument();
    });
  });
});

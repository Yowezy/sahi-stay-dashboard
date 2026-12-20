import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/renderApp';

describe('Account page', () => {
  it('shows the display-only founding plan and account session state', async () => {
    renderApp('/account');
    await screen.findByRole('heading', { name: 'الحساب', level: 1 });

    const plan = await screen.findByRole('region', { name: 'الباقة التأسيسية' });
    expect(within(plan).getByText('الباقة التأسيسية')).toBeInTheDocument();
    expect(within(plan).getByText(/أول 10 منشآت/)).toBeInTheDocument();
    expect(within(plan).getByText('249')).toBeInTheDocument();
    expect(within(plan).getByText(/747/)).toBeInTheDocument();
    expect(within(plan).getByText('نشطة')).toBeInTheDocument();
    expect(within(plan).getByText(/السعر مثبت حتى/)).toHaveTextContent(/19 ديسمبر 2027/);
    expect(within(plan).getByText(/12 شهراً بسعر ثابت/)).toBeInTheDocument();
    expect(within(plan).getByText(/ملغاة ضمن العرض التأسيسي/)).toBeInTheDocument();

    const login = screen.getByRole('region', { name: 'تسجيل الدخول' });
    expect(within(login).getByText('وضع البيانات التجريبية — بدون تسجيل دخول')).toBeInTheDocument();

    expect(
      screen.getByText(/لا توجد بوابة دفع إلكتروني داخل اللوحة/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/فترة تجريبية/)).not.toBeInTheDocument();
    expect(screen.queryByText(/تجربة مجانية/)).not.toBeInTheDocument();
  });
});

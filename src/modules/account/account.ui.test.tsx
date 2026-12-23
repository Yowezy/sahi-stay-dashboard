import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/renderApp';

describe('Account page', () => {
  it('shows neutral subscription pricing until the engine provides decided values', async () => {
    renderApp('/account');
    await screen.findByRole('heading', { name: 'الحساب', level: 1 });

    const plan = await screen.findByRole('region', { name: 'تفاصيل الاشتراك' });
    expect(within(plan).getByText('اشتراك Stay')).toBeInTheDocument();
    expect(within(plan).getByText('السعر غير محدد')).toBeInTheDocument();
    expect(within(plan).getByText('نشطة')).toBeInTheDocument();
    expect(within(plan).getAllByText(/مدة التثبيت غير محددة/).length).toBeGreaterThan(0);
    expect(within(plan).getAllByText(/غير محددة/).length).toBeGreaterThan(0);
    expect(within(plan).queryByText('249')).not.toBeInTheDocument();
    expect(within(plan).queryByText(/747/)).not.toBeInTheDocument();
    expect(within(plan).queryByText(/أول 10 منشآت/)).not.toBeInTheDocument();
    expect(within(plan).queryByText(/تأسيس/)).not.toBeInTheDocument();
    expect(within(plan).queryByText('0')).not.toBeInTheDocument();
    expect(within(plan).queryByText(/^0\s/)).not.toBeInTheDocument();

    const login = screen.getByRole('region', { name: 'تسجيل الدخول' });
    expect(within(login).getByText(/وضع البيانات التجريبية/)).toBeInTheDocument();

    expect(
      screen.getByText(/لا توجد بوابة دفع إلكتروني داخل اللوحة/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/فترة تجريبية/)).not.toBeInTheDocument();
    expect(screen.queryByText(/تجربة مجانية/)).not.toBeInTheDocument();
  });
});

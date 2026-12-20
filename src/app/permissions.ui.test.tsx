import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { createLocalRepositories, type Repositories } from '../data';
import { MemoryStorage } from '../test/memoryStorage';
import { FIXED_NOW, FIXED_TODAY } from '../test/renderApp';

function renderReadOnly(path: string): Repositories {
  vi.useFakeTimers({ now: FIXED_NOW, toFake: ['Date'] });
  const base = createLocalRepositories({
    storage: new MemoryStorage(),
    today: FIXED_TODAY,
    now: () => new Date(),
  });
  const repositories: Repositories = {
    ...base,
    capabilities: {
      editApartments: false,
      editCoordinators: false,
      editSettings: false,
      updateBookingStatus: false,
      manageWhatsApp: false,
    },
  };
  render(<App repositories={repositories} initialPath={path} />);
  return repositories;
}

const READ_ONLY_NOTE =
  /حساب الاستقبال للعرض فقط\. تعديل الشقق والمنسقين والحجوزات وإعدادات المنشأة متاح لصاحب الحساب\./;

describe('read-only reception permissions', () => {
  it('hides booking status actions and shows the read-only notice on bookings', async () => {
    renderReadOnly('/bookings');
    await screen.findByRole('heading', { name: 'الحجوزات', level: 1 });
    expect(await screen.findByText(READ_ONLY_NOTE)).toBeInTheDocument();
    await screen.findByRole('table', { name: 'جدول الحجوزات' });
    expect(screen.queryByRole('button', { name: /تأكيد الحجز/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /إلغاء الحجز/ })).not.toBeInTheDocument();
    expect(screen.getAllByText('عرض فقط').length).toBeGreaterThan(0);
  });

  it('hides confirm buttons on Today while keeping manual booking entry available', async () => {
    renderReadOnly('/today');
    await screen.findByRole('heading', { name: 'اليوم', level: 1 });
    await screen.findByRole('region', { name: 'بانتظار الدفع' });
    expect(screen.queryByRole('button', { name: /تأكيد دفع الحجز/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حجز جديد' })).toBeInTheDocument();
  });

  it('removes apartment and coordinator Crud actions for reception', async () => {
    renderReadOnly('/apartments');
    await screen.findByRole('heading', { name: 'الشقق', level: 1 });
    expect(await screen.findByText(READ_ONLY_NOTE)).toBeInTheDocument();
    await screen.findByRole('article', { name: 'شقة الياسمين' });
    expect(screen.queryByRole('button', { name: 'شقة جديدة' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^تعديل / })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^حذف / })).not.toBeInTheDocument();
  });

  it('removes coordinator CRUD actions for reception', async () => {
    renderReadOnly('/coordinators');
    await screen.findByRole('heading', { name: 'المنسقون', level: 1 });
    expect(await screen.findByText(READ_ONLY_NOTE)).toBeInTheDocument();
    await screen.findByRole('article', { name: 'سارة الحربي' });
    expect(screen.queryByRole('button', { name: 'منسق جديد' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^تعديل / })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^حذف / })).not.toBeInTheDocument();
  });

  it('shows bot messages and settings as read-only', async () => {
    const first = renderReadOnly('/bot-messages');
    expect(first.capabilities.editSettings).toBe(false);
    await screen.findByRole('heading', { name: 'رسائل البوت', level: 1 });
    expect(
      await screen.findByText('عرض فقط. تعديل رسائل البوت متاح لصاحب حساب المنشأة.'),
    ).toBeInTheDocument();
    await screen.findByText(/هلا والله ومرحبتين/);
    expect(screen.queryByRole('button', { name: 'حفظ' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'استعادة الافتراضي' })).not.toBeInTheDocument();
  });

  it('disables the settings form and hides WhatsApp simulation controls', async () => {
    renderReadOnly('/settings');
    await screen.findByRole('heading', { name: 'الإعدادات', level: 1 });
    expect(await screen.findByText(READ_ONLY_NOTE)).toBeInTheDocument();
    const stayName = await screen.findByLabelText(/اسم المنشأة/);
    expect(stayName).toBeDisabled();
    const save = screen.getByRole('button', { name: 'حفظ الإعدادات' });
    expect(save).toBeDisabled();
    expect(save).toHaveAttribute('title', 'تعديل البيانات متاح لصاحب حساب المنشأة فقط');
  });

  it('hides WhatsApp demo simulation buttons without manageWhatsApp capability', async () => {
    renderReadOnly('/connect-whatsapp');
    await screen.findByRole('heading', { name: 'ربط واتساب', level: 1 });
    await waitFor(() => expect(screen.getByTestId('whatsapp-status-badge')).toHaveTextContent('متصل'));
    expect(
      screen.queryByRole('region', { name: 'أدوات العرض التجريبي' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'محاكاة الانقطاع' })).not.toBeInTheDocument();
    expect(screen.getByText('واتساب مرتبط ويعمل')).toBeInTheDocument();
  });
});

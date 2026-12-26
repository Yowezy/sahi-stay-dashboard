import { render, screen, within } from '@testing-library/react';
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
      manageWhatsAppLinking: false,
      manageMembers: false,
    },
  };
  window.history.replaceState(null, '', `#${path}`);
  render(<App repositories={repositories} initialPath={path} />);
  return repositories;
}

const READ_ONLY_NOTE = /حساب الاستقبال للعرض فقط/;

describe('read-only reception permissions', () => {
  it('hides booking status actions and shows the read-only notice on bookings', async () => {
    renderReadOnly('/bookings');
    await screen.findByRole('heading', { name: 'الحجوزات', level: 1 });
    expect(await screen.findByText(READ_ONLY_NOTE)).toBeInTheDocument();
    await screen.findByRole('table', { name: 'جدول الحجوزات' });
    expect(screen.queryByRole('button', { name: /تأكيد الحجز/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /إلغاء الحجز/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'حجز جديد' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /إعادة إرسال/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /عرض إثبات دفع/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /تفاصيل حجز/ }).length).toBeGreaterThan(0);
    expect(screen.queryByText(/وصل — بانتظار المراجعة/)).not.toBeInTheDocument();
  });

  it('hides confirm and manual booking actions on Today for reception', async () => {
    renderReadOnly('/today');
    await screen.findByRole('heading', { name: 'اليوم', level: 1 });
    await screen.findByRole('region', { name: 'يحتاج إجراء' });
    expect(screen.queryByRole('link', { name: /بانتظار التأكيد/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /تأكيد دفع الحجز/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'حجز جديد' })).not.toBeInTheDocument();
  });

  it('removes apartment CRUD actions for reception', async () => {
    renderReadOnly('/apartments');
    await screen.findByRole('heading', { name: 'الشقق', level: 1 });
    expect(await screen.findByText(READ_ONLY_NOTE)).toBeInTheDocument();
    await screen.findByRole('heading', { name: 'شقة الياسمين' });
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

  it('hides owner-only routes from reception navigation while keeping safe pages visible', async () => {
    const repositories = renderReadOnly('/today');
    expect(repositories.capabilities.editSettings).toBe(false);
    expect(repositories.capabilities.manageWhatsAppLinking).toBe(false);
    await screen.findByRole('heading', { name: 'اليوم', level: 1 });
    const nav = screen.getByRole('navigation', { name: 'أقسام اللوحة' });
    expect(within(nav).getByRole('link', { name: 'اليوم' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'الحجوزات' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'الشقق' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'المنسقون' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'الحساب' })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'ربط واتساب' })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'رسائل البوت' })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'الإعدادات' })).not.toBeInTheDocument();
    expect(screen.queryByText('التواصل والأتمتة')).not.toBeInTheDocument();
  });

  it.each(['/settings', '/bot-messages', '/connect-whatsapp', '/confirmation'])(
    'falls back to a safe route when reception opens owner-only route %s',
    async (path) => {
      renderReadOnly(path);
      await screen.findByRole('heading', { name: 'اليوم', level: 1 });
      expect(screen.queryByRole('heading', { name: 'الإعدادات', level: 1 })).not.toBeInTheDocument();
      expect(
        screen.queryByRole('heading', { name: 'رسائل البوت', level: 1 }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('heading', { name: 'ربط واتساب', level: 1 }),
      ).not.toBeInTheDocument();
    },
  );

  it('keeps the safe account page readable for reception', async () => {
    renderReadOnly('/account');
    await screen.findByRole('heading', { name: 'الحساب', level: 1 });
    expect(await screen.findByRole('region', { name: 'تفاصيل الاشتراك' })).toBeInTheDocument();
  });
});

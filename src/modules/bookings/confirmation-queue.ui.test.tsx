import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/renderApp';
import { parseBookingFilters, serializeBookingFilters, filterBookings, DEFAULT_BOOKING_FILTERS } from './bookingFilters';
import { confirmationQueue, needsConfirmation } from './confirmationQueue';
import { createSeedData } from '../../data/seed';
import { FIXED_TODAY } from '../../test/renderApp';

describe('confirmation queue predicate and filters', () => {
  it('queue contains claimed awaiting only, oldest claimed first', () => {
    const seed = createSeedData(FIXED_TODAY);
    const queue = confirmationQueue(seed.bookings);
    expect(queue).toHaveLength(3);
    expect(queue.every(needsConfirmation)).toBe(true);
    expect(queue.map((b) => b.guestName)).toEqual(['خالد الشمري', 'هند الزهراني', 'سلطان القحطاني']);
  });
  it('filter params round-trip and invalid values fall back', () => {
    const filters = { ...DEFAULT_BOOKING_FILTERS, chip: 'cancelled' as const, search: 'خالد', sort: 'arrival' as const };
    expect(parseBookingFilters(serializeBookingFilters(filters))).toEqual(filters);
    expect(parseBookingFilters(new URLSearchParams('chip=bogus&sort=x&source=y')).chip).toBe('needs-action');
  });
  it('search matches Saudi phone with or without country prefix', () => {
    const seed = createSeedData(FIXED_TODAY);
    const byLocal = filterBookings(seed.bookings, { ...DEFAULT_BOOKING_FILTERS, chip: 'all', search: '0551001001' }, FIXED_TODAY);
    const byIntl = filterBookings(seed.bookings, { ...DEFAULT_BOOKING_FILTERS, chip: 'all', search: '966551001001' }, FIXED_TODAY);
    expect(byLocal.map((b) => b.guestName)).toEqual(['خالد الشمري']);
    expect(byIntl.map((b) => b.guestName)).toEqual(['خالد الشمري']);
  });
});

describe('confirmation queue page', () => {
  it('shows 3 proofs, opens detail with proof and amount, confirm advances to next', async () => {
    const { repositories, user } = renderApp('/confirmation');
    await screen.findByRole('heading', { name: 'بانتظار التأكيد', level: 1 });
    const list = await screen.findByRole('list', { name: 'إثباتات بانتظار التأكيد' });
    expect(within(list).getAllByRole('button', { name: /مراجعة إثبات حجز/ })).toHaveLength(3);
    expect(screen.queryByRole('button', { name: /تأكيد الكل/ })).not.toBeInTheDocument();
    const first = (await repositories.bookings.list()).find((b) => b.guestName === 'خالد الشمري')!;
    await user.click(within(list).getByRole('button', { name: new RegExp(`مراجعة إثبات حجز خالد الشمري ${first.reference}`) }));
    const drawer = await screen.findByRole('dialog', { name: /خالد الشمري/ });
    expect(await within(drawer).findByAltText(`إثبات تحويل الحجز ${first.reference}`)).toBeInTheDocument();
    expect(within(drawer).getByText(/المبلغ المتوقع/)).toBeInTheDocument();
    expect(within(drawer).getByText('1 من 3')).toBeInTheDocument();
    await user.click(within(drawer).getByRole('button', { name: `تأكيد الحجز ${first.reference}` }));
    await waitFor(async () => expect((await repositories.bookings.get(first.id))?.status).toBe('confirmed'));
    const next = await screen.findByRole('dialog', { name: /هند الزهراني/ });
    expect(within(next).getByText(/من 2/)).toBeInTheDocument();
  });

  it('reject proof requires a reason and returns booking to awaiting payment', async () => {
    const { repositories, user } = renderApp('/confirmation');
    await screen.findByRole('heading', { name: 'بانتظار التأكيد', level: 1 });
    const target = (await repositories.bookings.list()).find((b) => b.guestName === 'هند الزهراني')!;
    await user.click(await screen.findByRole('button', { name: new RegExp(`مراجعة إثبات حجز هند الزهراني ${target.reference}`) }));
    const drawer = await screen.findByRole('dialog', { name: /هند الزهراني/ });
    await user.click(within(drawer).getByRole('button', { name: 'رفض الإثبات' }));
    await user.click(within(drawer).getByRole('button', { name: 'رفض الإثبات وإبلاغ الضيف' }));
    expect(await within(drawer).findByRole('alert')).toHaveTextContent(/من 3 إلى 500/);
    await user.type(within(drawer).getByLabelText('سبب الرفض'), 'المبلغ المحوّل غير مطابق للمبلغ المطلوب.');
    await user.click(within(drawer).getByRole('button', { name: 'رفض الإثبات وإبلاغ الضيف' }));
    await waitFor(async () => {
      const saved = await repositories.bookings.get(target.id);
      expect(saved?.status).toBe('awaiting-payment');
      expect(saved?.paymentStatus).toBe('unpaid');
      expect(saved?.paymentProofUrl).toBeNull();
    });
  });

  it('deep link opens exact booking; bookings deep link redirects claimed to queue', async () => {
    const { repositories } = renderApp('/today');
    const target = (await repositories.bookings.list()).find((b) => b.guestName === 'سلطان القحطاني')!;
    window.location.hash = `/bookings/${target.id}`;
    await screen.findByRole('heading', { name: 'بانتظار التأكيد', level: 1 });
    expect(await screen.findByRole('dialog', { name: /سلطان القحطاني/ })).toBeInTheDocument();
  });

  it('unknown deep link lands on bookings with a notice, never Today', async () => {
    renderApp('/bookings/does-not-exist');
    await screen.findByRole('heading', { name: 'الحجوزات', level: 1 });
    expect(await screen.findByText(/ما لقينا الحجز المطلوب/)).toBeInTheDocument();
  });

  it('owner top menu has every page with confirmation count and no bottom bar; calendar shows holds distinctly', async () => {
    const { user } = renderApp('/today');
    await screen.findByRole('heading', { name: 'اليوم', level: 1 });
    expect(screen.queryByRole('navigation', { name: 'التنقل الرئيسي' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'فتح القائمة' }));
    const menu = await screen.findByRole('dialog', { name: 'القائمة' });
    for (const name of ['اليوم', 'الحجوزات', 'التقويم', 'الشقق', 'المنسقون', 'ربط واتساب', 'رسائل البوت', 'الإعدادات', 'الحساب', 'الجلسات']) {
      expect(within(menu).getByRole('link', { name })).toBeInTheDocument();
    }
    expect(within(menu).getByRole('link', { name: /بانتظار التأكيد، 3/ })).toBeInTheDocument();
    // Official shadcn Sidebar-on-mobile composition: capped-width sheet,
    // scrollable nav between pinned header/footer, logout in the footer.
    expect(menu.className).toContain('max-w-[min(18rem,85vw)]');
    expect(menu.className).toContain('max-h-dvh');
    const menuNav = within(menu).getByRole('navigation', { name: 'أقسام اللوحة' });
    expect(menuNav.className).toContain('overflow-y-auto');
    expect(menuNav.className).toContain('min-h-0');
    expect(within(menu).getAllByRole('button', { name: 'إغلاق' })).toHaveLength(1);
    expect(within(menu).getByRole('button', { name: 'إغلاق' }).closest('[data-slot="sheet-header"]')).not.toBeNull();
    await user.click(within(menu).getByRole('link', { name: 'التقويم' }));
    await screen.findByRole('heading', { name: 'التقويم', level: 1 });
    const grid = await screen.findByRole('table', { name: /تقويم الشقق/ });
    expect(within(grid).getAllByRole('columnheader')).toHaveLength(15);
    expect(within(grid).getAllByText('بانتظار التأكيد').length).toBeGreaterThan(0);
    expect(within(grid).queryByText('لطيفة الغامدي')).not.toBeInTheDocument();
  });

  it('proof viewer refreshes an expired signed link inside the viewer', async () => {
    const { repositories, user } = renderApp('/confirmation');
    await screen.findByRole('heading', { name: 'بانتظار التأكيد', level: 1 });
    const target = (await repositories.bookings.list()).find((b) => b.guestName === 'خالد الشمري')!;
    await user.click(await screen.findByRole('button', { name: new RegExp(`مراجعة إثبات حجز خالد الشمري ${target.reference}`) }));
    const drawer = await screen.findByRole('dialog', { name: /خالد الشمري/ });
    const img = await within(drawer).findByAltText(`إثبات تحويل الحجز ${target.reference}`);
    fireEvent.error(img);
    await waitFor(() => expect(within(drawer).getByAltText(`إثبات تحويل الحجز ${target.reference}`)).toBeInTheDocument());
    expect(within(drawer).queryByText(/تعذّر عرض الإثبات/)).not.toBeInTheDocument();
  });
});

// @ts-expect-error Node built-ins are available in the Vitest runtime.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/index.css', 'utf8');

describe('mobile booking card layout guards', () => {
  it('flows booking status without absolute overlap and preserves long Arabic wrapping', () => {
    expect(css).not.toMatch(
      /\.bookings-table td\[data-label='الحالة'\]\s*\{[^}]*position:\s*absolute/s,
    );
    expect(css).not.toContain('padding-left: 8.25rem');
    expect(css).toMatch(
      /#main-content \.bookings-table td\[data-label='الحالة'\]\s*\{[^}]*grid-area:\s*status;[^}]*position:\s*static;/s,
    );
    expect(css).not.toMatch(/\.day-item \.status-badge\s*\{[^}]*position:\s*absolute/s);
    expect(css).toMatch(/#main-content \.day-item strong\s*\{[^}]*overflow-wrap:\s*anywhere;/s);
  });
});

const apartmentCalendar = readFileSync(
  'src/modules/apartments/ApartmentCalendar.tsx',
  'utf8',
);
const calendarPage = readFileSync('src/modules/calendar/CalendarPage.tsx', 'utf8');

describe('booking drawer and calendar layout guards', () => {
  it('keeps drawer geometry separate from centered dialog geometry', () => {
    const dialog = readFileSync('src/components/ui/dialog.tsx', 'utf8');
    const drawer = dialog.match(/variant === "drawer" &&\s*"([^"]+)"/)?.[1] ?? '';
    expect(drawer).toContain('inset-0');
    expect(drawer).not.toContain('translate');
    expect(drawer).not.toContain('top-1/2');
    expect(css).not.toMatch(/\.booking-detail-drawer\s*\{[^}]*translate:/s);
    expect(css).toMatch(/\.booking-detail-body\s*\{[^}]*overflow-y:\s*auto;/s);
  });

  it('keeps apartment availability inside its card instead of the occupancy table width', () => {
    expect(apartmentCalendar).toContain('apartment-availability-grid');
    expect(apartmentCalendar).not.toContain('calendar-grid');
    expect(calendarPage).toContain('occupancy-calendar');
    expect(css).toMatch(
      /\.apartment-availability-grid\s*\{[^}]*grid-template-columns:\s*repeat\(7, minmax\(0, 1fr\)\);/s,
    );
    expect(css).not.toMatch(/\.apartment-availability-grid\s*\{[^}]*min-width:\s*980px/s);
  });

  it('contains calendar horizontal scrolling inside the card on mobile', () => {
    expect(css).toMatch(/\.calendar-scroll\s*\{[^}]*overflow-x:\s*auto;/s);
    expect(css).toMatch(/\.calendar-scroll\s*\{[^}]*max-width:\s*100%;/s);
    expect(css).toMatch(/\.mobile-bottom-nav-badge\s*\{[^}]*font-size:\s*12px;/s);
  });
});

describe('compact mobile bookings and calendar guards', () => {
  it('renders bookings as compact rows with a whole-row tap target', () => {
    expect(css).toMatch(/#main-content \.bookings-table tr\s*\{[^}]*min-height:\s*84px;/s);
    expect(css).toMatch(
      /#main-content \.bookings-table td\[data-label='الإجراءات'\]\s*\{[^}]*position:\s*absolute;[^}]*inset:\s*0;/s,
    );
    expect(css).toMatch(/\.filter-card:not\(\.is-open\) \.field:not\(\.filter-search\)/);
  });

  it('keeps the mobile calendar apartment column sticky and compact', () => {
    expect(css).toMatch(
      /\.occupancy-calendar \.calendar-apartment-cell\s*\{[^}]*right:\s*0;/s,
    );
    expect(css).toMatch(/\.occupancy-calendar\s*\{[^}]*min-width:\s*776px;/s);
    expect(css).toMatch(/\.calendar-month\s*\{[^}]*display:\s*none;/s);
  });
});

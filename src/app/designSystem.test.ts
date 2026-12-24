// @ts-expect-error Node built-ins are available in the Vitest runtime.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const css = readFileSync('src/index.css', 'utf8');
const bookings = readFileSync('src/modules/bookings/BookingsPage.tsx', 'utf8');
const alert = readFileSync('src/components/ui/alert.tsx', 'utf8');
const button = readFileSync('src/components/ui/button.tsx', 'utf8');
const input = readFileSync('src/components/ui/input.tsx', 'utf8');
const badge = readFileSync('src/components/ui/badge.tsx', 'utf8');
const table = readFileSync('src/components/ui/table.tsx', 'utf8');
describe('narrow design-system rules', () => {
  it('keeps Arabic letter spacing and touch rules', () => {
    expect(css).toContain(':lang(ar) { letter-spacing: 0 !important; }');
    expect(css).toContain('.booking-chip { min-height: 48px !important; }');
    expect(css).toContain('--brand-lime-foreground');
  });
  it('uses filter buttons, not tabs without panels', () => {
    expect(bookings).toContain('aria-pressed={active}');
    expect(bookings).not.toContain('TabsTrigger');
    expect(bookings).toContain('<caption className="sr-only">');
    expect(bookings).not.toMatch(/text-\[(?:9|10|11)px\]/);
  });
  it('uses the approved standard desktop component scale', () => {
    expect(button).toContain('"h-9 gap-1.5 px-3 text-sm');
    expect(input).toContain('"h-9 ');
    expect(badge).toContain('h-6 ');
    expect(badge).toContain('text-xs');
    expect(table).toContain('caption-bottom text-sm');
    expect(bookings).toContain('lg:min-h-10');
  });
  it('keeps static alerts non-assertive and motion reduced', () => {
    expect(alert).not.toContain('role="alert"');
    expect(css).toContain('prefers-reduced-motion: reduce');
  });
});

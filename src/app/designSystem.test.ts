// @ts-expect-error Node built-ins are available in the Vitest runtime.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const css = readFileSync('src/index.css', 'utf8');
const bookings = readFileSync('src/modules/bookings/BookingsPage.tsx', 'utf8');
const alert = readFileSync('src/components/ui/alert.tsx', 'utf8');
const button = readFileSync('src/components/ui/button.tsx', 'utf8');
const input = readFileSync('src/components/ui/input.tsx', 'utf8');
const badge = readFileSync('src/components/ui/badge.tsx', 'utf8');
const table = readFileSync('src/components/ui/table.tsx', 'utf8');
const popover = readFileSync('src/components/ui/popover.tsx', 'utf8');
const pageHeader = readFileSync('src/components/PageHeader.tsx', 'utf8');
const calendar = readFileSync('src/modules/calendar/CalendarPage.tsx', 'utf8');
const drawer = readFileSync('src/modules/bookings/BookingDetailDrawer.tsx', 'utf8');
const proof = readFileSync('src/modules/bookings/ProofViewer.tsx', 'utf8');
const today = readFileSync('src/modules/bookings/TodayPage.tsx', 'utf8');
const coordinators = readFileSync('src/modules/coordinators/CoordinatorsPage.tsx', 'utf8');
const settings = readFileSync('src/modules/settings/SettingsPage.tsx', 'utf8');
const login = readFileSync('src/modules/auth/LoginPage.tsx', 'utf8');
const emailCode = readFileSync('src/modules/auth/EmailCodePage.tsx', 'utf8');
const companyCreation = readFileSync('src/modules/auth/CompanyCreationPage.tsx', 'utf8');
const invitation = readFileSync('src/modules/auth/InvitationAcceptancePage.tsx', 'utf8');
const members = readFileSync('src/modules/members/MembersPage.tsx', 'utf8');
const sessions = readFileSync('src/modules/sessions/SessionsPage.tsx', 'utf8');
const switcher = readFileSync('src/modules/auth/OrganizationSwitcher.tsx', 'utf8');
const authProvider = readFileSync('src/app/AuthProvider.tsx', 'utf8');

/** OKLCH -> relative luminance (WCAG), via linear sRGB. */
function oklchLuminance(lightness: number, chroma: number, hueDegrees: number): number {
  const hue = (hueDegrees * Math.PI) / 180;
  const a = chroma * Math.cos(hue);
  const b = chroma * Math.sin(hue);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const red = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const green = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const blue = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(luminanceA: number, luminanceB: number): number {
  const [lighter, darker] = [Math.max(luminanceA, luminanceB), Math.min(luminanceA, luminanceB)];
  return (lighter + 0.05) / (darker + 0.05);
}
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
  it('keeps the desktop focus ring at 3:1 against background and muted', () => {
    const rootBlock = css.slice(css.indexOf(':root {'), css.indexOf('.dark {'));
    const ring = rootBlock.match(/--ring: oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/);
    const muted = rootBlock.match(/--muted: oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/);
    expect(ring).not.toBeNull();
    expect(muted).not.toBeNull();
    const ringLuminance = oklchLuminance(Number(ring![1]), Number(ring![2]), Number(ring![3]));
    // --background is #f9f9f9.
    const backgroundLuminance = ((0xf9 / 255 + 0.055) / 1.055) ** 2.4;
    const mutedLuminance = oklchLuminance(Number(muted![1]), Number(muted![2]), Number(muted![3]));
    expect(contrast(ringLuminance, backgroundLuminance)).toBeGreaterThanOrEqual(3);
    expect(contrast(ringLuminance, mutedLuminance)).toBeGreaterThanOrEqual(3);
  });
  it('gives styled action links and the settings switch row a 44px+ mobile target', () => {
    expect(css).toContain('.action-link { min-height: 48px; }');
    expect(drawer.match(/action-link inline-flex min-h-11/g)).toHaveLength(2);
    expect(proof).toContain('action-link inline-flex min-h-11');
    expect(today).toContain('action-link inline-flex min-h-11');
    expect(coordinators).toContain('action-link inline-flex min-h-11');
    expect(coordinators).toContain('py-2');
    expect(settings).toContain('<label htmlFor="settings-staff-handoff" className="switch-row flex min-h-12');
  });
  it('ships the RTL popover, hides the page description below lg, and marks calendar today', () => {
    expect(popover).toContain('dir = "rtl"');
    expect(popover).toContain('data-slot="popover-content"');
    expect(pageHeader).toContain('hidden max-w-2xl');
    expect(pageHeader).toContain('lg:block');
    expect(calendar).toContain("aria-current={date === today ? 'date' : undefined}");
    expect(existsSync('src/components/ui/tabs.tsx')).toBe(false);
  });

  it('keeps the new account interfaces on shared Sahi primitives and mobile auth scale', () => {
    expect(css).toContain('.auth-screen .auth-card');
    expect(css).toContain("[data-slot='button'][data-variant='default']");
    expect(css).toContain('height: 52px;');
    expect(css).toContain('height: 48px;');
    expect(login).toContain('المتابعة باستخدام Google');
    expect(login).toContain('المتابعة برمز البريد الإلكتروني');
    expect(login).not.toContain('type="password"');
    expect(login).not.toContain('كلمة المرور"');
    expect(emailCode).toContain('maxLength={6}');
    expect(emailCode).toContain('autoComplete="one-time-code"');
    expect(emailCode).toContain('formatNumber(cooldown)');
    expect(companyCreation).toContain('<RadioGroup');
    expect(companyCreation).toContain('createCompany({ companyName: trimmedName, sector })');
    expect(companyCreation).not.toMatch(/subscription|trial/i);
    expect(invitation).toContain('membershipRoleLabel');
    expect(invitation).toContain('ConfirmDialog');
    expect(members).toContain('<FormField');
    expect(members).toContain('ConfirmDialog');
    expect(members).toContain('membershipRoleLabel');
    expect(sessions).toContain('revokeOtherSessions');
    expect(sessions).toContain('revokeAllSessions');
    expect(sessions).toContain('ConfirmDialog');
    expect(switcher).toContain('organizations.length <= 1');
    expect(switcher).toContain('switchOrganization');
    expect(authProvider).not.toContain('console.');
  });
});

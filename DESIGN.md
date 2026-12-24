# Sahi Stay — Design System (STC Bank mobile reference scale)

This document records the scale, typography, color, RTL and code-splitting rules implemented for the SAHI STAY dashboard. The mobile scale (`< lg`) follows the **STC Bank reference values**: body 16, secondary 14, caption minimum 12, page title 24, section titles 20, card titles 17, stat numbers 30, subscription price 32, primary CTA 52, secondary buttons 48, inputs/selects 52, chips 44, tags/badges 28, icons 24/20/16, page/card padding 16, section gaps 24, item gaps 12, list rows 64, and card/dialog radius 16 with control radius 12.

Desktop (≥ 1024px / `lg`) uses the approved standard operational scale below; layout and identity are preserved. All mobile scale rules live in `src/index.css` inside `@media (max-width: 1023px)` and are scoped to `:where(#main-content, .mobile-topbar, .auth-screen, [data-slot='dialog-content'], [data-slot='sheet-content'], [data-slot='alert-dialog-content'])`; mobile-only sidebar rules keep the sidebar design intact and apply the STC scale to its nav items, icons, caption floor, close/logout controls, stay card and badges.

## Breakpoints and scope

- Mobile scale: `< lg` → `@media (max-width: 1023px)` only. No desktop value is changed.
- Desktop: `≥ 1024px` → standard scale: default button/input/select 36px with 14px text, badge 24px/12px, card/dialog/sheet base 14px with 17px titles, table 14px with roomier cells, filter controls 40px/14px, alert 14px with 16px inline / 12px block padding.
- Mobile scope selectors: `#main-content`, `.mobile-topbar`, `.auth-screen`, `[data-slot='dialog-content']`, `[data-slot='sheet-content']`, `[data-slot='alert-dialog-content']`, plus separate mobile-only rules under the same media query for `.sidebar` (nav sizing, caption floor, controls, card and badge scale within the sidebar design).
- Sidebar mobile nav: `.nav-link` `48px` min-height with `15px` text, `.nav-icon` `24px` glyph in a `32px` box; close button `44px × 44px` with `24px` icon; logout `48px` / `16px`; stay card radius `16px` with `16px` padding; sidebar badges `28px`/`13px` semibold; the stay name stays fully visible and wraps.

## Mobile STC Bank reference scale (`< lg`)

### Typography

| Role | Mobile size | Notes |
| --- | --- | --- |
| Body / list text | `16px` / line-height 1.5 | scope base; `.text-base`, `.text-sm`, list rows; `overflow-wrap: break-word` |
| Secondary copy | `14px` / line-height 1.5–1.55 | `.text-xs`, card descriptions/subtitles, field labels, hints, errors, auth error |
| Caption / minimum | `12px` / line-height 1.45 | `9px`/`10px`/`11px`/`0.625rem` utilities are raised to `12px` in the scope and sidebar labels; no visible mobile text is below `12px` |
| Page title (`h1`) | `24px` max / 1.35 | auth title included |
| Section title (`h2`) | `20px` / 1.4 | |
| Card / editor title (`h3`, `.card-title`, `[data-slot='card-title']`, `.bot-editor-title`) | `17px` / 1.4 | card titles beat the `h2` section size |
| Dialog title (`[data-slot='dialog-title']`) | `20px` / 1.4 | |
| Stat numbers (`.stat-number`) | `30px` / 1 | Today counts |
| Subscription price (`.sub-amount`) | `32px` / 1 | Account page monthly price and upfront total |
| Auth footer / subcopy | `12px` / `14px` | `.auth-foot`, `.auth-sub` |
| Sidebar nav item | `15px` / 1.4 | mobile-only `.sidebar .nav-link` |

Font families are described under **Thmanyah Serif Display** below. Buttons, chips and input text sizes are listed under **Controls**.

### Controls and touch targets

- Primary CTA (`[data-slot='button'][data-variant='default']` in scope): height exactly `52px`, text `16px`, padding inline `1rem`, radius `12px`, `min/max-height: 52px`.
- Secondary buttons (outline/secondary/ghost/destructive buttons and `.group/button` links): height exactly `48px`, text `16px`, padding inline `1rem`, radius `12px`.
- Icon-only buttons (`[data-size^='icon']`, topbar menu button): `44px × 44px` box, icon `24px`, radius `12px`.
- Inputs and native selects: height `52px`, text `16px` (prevents iOS zoom without a viewport hack), white surface `#fff`, radius `12px`, inline padding `1rem`; select end padding `2.5rem`; select icon `16px` centered vertically (including compact selects); `.input-with-icon` inputs use `2.75rem` inline-start padding so the icon never overlaps text.
- Textareas: min-height `5.5rem`, text `16px`, line-height 1.5, white surface, radius `12px`, padding `0.75rem 1rem`.
- Bot template editor (`.bot-template-editor`): text `16px`, line-height 1.5, padding `0.75rem 1rem`, mirror/input/token radius `12px`.
- Choice chips (`.pill-choice`): min-height `44px`, radius `12px`, text `15px`, gap `0.375rem`. Variable chips (`.bot-variable-chip`): `44px` height, radius `12px`, text `15px`.
- Booking status filter chips (`.booking-chip`): `48px` min-height on mobile (`40px` desktop), radius `12px`, text `15px`; they are `aria-pressed` toggle buttons, not Tabs (see the filter pattern below). Styled action links (`.action-link`: drawer contact links, proof original link, Today all-bookings link, coordinator phone link) are `48px` min-height on mobile; applied-filter remove buttons are `44px × 44px`; the settings staff-handoff switch row is one whole-row label at least `48px` high.
- Minimum touch target `44px`:
  - buttons are `44/48/52px`, chips `44px`, inputs/selects `52px`, check cards/day toggles and calendar nights min-height `44px`;
  - checkbox / radio: control is `20px`/`16px` with `::after { inset: -14px }` → `48px`/`44px` hit area;
  - tag remove button: `16px` icon + `::after { inset: -12px }` → `44px`;
  - sidebar nav items `48px`; sidebar close is a real `44px × 44px` box with a `24px` icon and logout is `48px` high with `16px` text and `12px` radius; brand links min-height `44px`.
- Checkbox: `20px × 20px`, radius `5px`, check icon `16px`. Radio: circular (`9999px`) with expanded hit area.
- List rows: `.bot-message-row`, `.day-item` and stacked `.bookings-table tr` have min-height `64px`; bot message rows use `16px` text, radius `12px`, padding `0.75rem 1rem`.
- Dialog panels keep their viewport-bounded max-height with internal scrolling (`.modal-body` scrolls; header/footer stay reachable); cards grow with long content.

### Icons

- Max mobile icon size: `24px` for nav/action icons (except the logo, which is unchanged).
- 24px: sidebar nav icons, icon-button glyphs, topbar menu icon.
- 20px: inline/content icons and button icons inside text buttons.
- 16px: small indicators — badge icons (`!important` override), alert icons, checkbox check, tag remove, native select icon.

### Spacing and radii

- Page padding `16px` (`#main-content`); section gaps `24px` (`.page`, `.settings-form`, `.bot-messages-layout`); item gaps `12px` (card `.gap-4`/`.gap-3`, form grids, card grids, day grids, bot editor, tag list/input, filter grids).
- Card padding `16px`: default `--card-spacing: 1rem` and `data-size="sm"` `1rem`; cards with `.py-4`/`.py-5` use `1rem`; card `.px-4`/`.px-5` → `1rem`; bot editor padding `1rem`; auth card padding `1rem`; modal body padding `1rem`, modal footer `0.75rem 1rem`; stacked booking rows/tbody padding `1rem` with `0.75rem` gaps.
- Tags and badges: single-line height `28px` (`min-height: 28px`, grows naturally if a long tag wraps), text `13px` semibold, padding inline `12px`, fully round (`9999px`); applied to `[data-slot='badge']`, `.tag-chip`, `.wa-status` and `.schedule-summary > li`.
- Radii:
  - controls, buttons, inputs/selects/textareas, pills, variable chips, list rows, bot editor, info strips, bot preview bubble, bot tokens/template: `12px`;
  - cards (`[data-slot='card']`, `.apartment-card`, `.coordinator-card`) and stacked booking row cards: `16px`;
  - dialogs: `16px`;
  - checkboxes: `5px`;
  - radio circles and tags/badges: fully round (`9999px`);
  - dividers (`hr`, `[data-slot='separator']`, booking table cell borders): square (`0`).
- Desktop radii are unchanged; no shared radius tokens were edited.

### Sidebar

- Design/colors/layout kept; mobile-only rules under `@media (max-width: 1023px)`: nav item min-height `48px` (`12px` inline padding, `12px` gap), text `15px`, icon `24px` in a `32px` icon box; sidebar labels have the `12px` caption floor; close button is `44px × 44px` (padding `0`, radius `12px`, `24px` icon); logout is `48px` high (`16px` text, `12px` radius); the stay card keeps its design with `16px` padding and radius, and sidebar badges use the scaled `28px`/`13px` semibold full-round style; stay name remains fully visible and wrapping (`w-full [overflow-wrap:anywhere]`). Desktop sidebar is unchanged.

### Long Arabic labels

- Scope uses `overflow-wrap: break-word`; card titles and bot preview use `break-words` / `overflow-wrap: anywhere`; the sidebar stay name uses `w-full [overflow-wrap:anywhere]`. Checked at 390px and 360px across screens and dialogs: no horizontal document overflow (`scrollWidth === innerWidth`) and no text under 12px. Desktop sidebar name is unchanged and fits.

## Mobile colors (scoped, desktop untouched)

Declared only inside `@media (max-width: 1023px)` on the scope selector; no new semantic tokens:

- `--input: oklch(0.87 0.004 106.5)` (lightness 0.87, chroma 0.004 ≤ 0.005);
- `--ring: oklch(0.45 0.005 106.5)` (neutral dark, chroma 0.005 ≤ 0.01);
- `--muted-foreground: oklch(0.54 0.008 106.5)` (chroma 0.008 ≤ 0.01; ≈5.05:1 on white, ≈4.58:1 on `--muted`);
- `--muted: oklch(0.966 0.005 106.5)` (chroma 0.005 ≤ 0.01);
- `--destructive: oklch(0.505 0.16 27.325)` (refined red, never saturated; desktop value untouched);
- inputs/selects use white background (`#fff`) on mobile.
- Status colors (`StatusBadge` emerald/amber/red/stone classes) are frozen and untouched.
- Mobile alerts/banners (`[data-slot='alert']`, `.info-strip`, bot/confirm/auth warnings) use a white `--card` surface, neutral `--border`, foreground text with colored icons only: amber-700 for readonly/maps/warning strips, refined `--destructive` for error/state icons. Icon-less bot variable/delete warnings and confirm errors use the refined destructive text color.
- Desktop tokens remain: `--muted-foreground: oklch(0.58 0.031 107.3)`, `--destructive: oklch(0.577 0.245 27.325)`, `--input: oklch(0.93 0.007 106.5)`, `--ring: oklch(0.45 0.01 106.5)` (darkened 2026-12-24 so the desktop focus ring clears 3:1 against `--background` and `--muted`; `--sidebar-ring` matches), `--muted: oklch(0.966 0.005 106.5)`.
- Brand palette remains black/white/neutral gray/lime `#c6f135`.

## Thmanyah Serif Display (headings and display numbers)

- Source: official `@dawod/thmanyah-font-web@1.2.0` package contents, pinned and bundled locally in `src/assets/fonts/` — no runtime/network font dependency.
- Files and SHA-256:
  - `thmanyah-serif-display-Regular.woff2` (weight 400): `214a70d9dabcfa18649086841c25ccc67ef6630179837834bcffd3a149131ca6`
  - `thmanyah-serif-display-Medium.woff2` (weight 500): `e21a2ea53f90d8e57560d34e0f7dd613d0ebd3a6a19a9a2af3e258638f5f6259`
  - `thmanyah-serif-display-Bold.woff2` (weight 700): `d36da84ee5423145415425bdd9c10dc27f57a66afec031bd7b78e662572846ce`
- `@font-face` in `src/index.css`: `font-display: swap`, weights 400/500/700, `unicode-range` covering Arabic, Arabic Presentation Forms, Latin, Latin-1 and Latin Extended.
- Variable: `--heading-font-family` defaults to `var(--font-sans)` at `:root` (keeps the sidebar untouched); overridden to `'Thmanyah Serif Display', 'IBM Plex Sans Arabic', sans-serif` only on `#main-content`, `.mobile-topbar`, `.auth-screen`, `[data-slot='dialog-content']`, `[data-slot='sheet-content']`, `[data-slot='alert-dialog-content']`.
- Applied to:
  - all semantic headings `h1`–`h6` in the scope (page titles, card/section titles, modal/dialog/login titles, empty-state labels), including explicit `font-heading` classes on headings;
  - display numbers: Today stat numbers (`.stat-number`) and subscription amounts only when returned by the engine (plus other display numbers via `font-heading` where already used). Undecided pricing is shown as neutral text, never a hardcoded number.
- Body copy, buttons, inputs, selects, textareas, bot editor/preview and the sidebar keep the existing `Space Grotesk Variable` / `IBM Plex Sans Arabic` stack.
- Latin digits everywhere: shared formatter `NUMBER_LOCALE = 'ar-SA-u-nu-latn'` and `formatNumber()` in `src/shared/format.ts`; dates/times use `formatDateAr`, `formatTimeAr`, `formatShortDateAr`; Arabic words stay Arabic.

## RTL

- Root `Direction.Provider dir="rtl"` wraps the whole app in `src/App.tsx`; `index.html` has `<html lang="ar" dir="rtl">`.
- Radix primitives default to RTL at the shared level: `RadioGroup`, `DialogContent`, `SheetContent`, and `PopoverContent` set `dir="rtl"`.
- Primitives present and used: `alert`, `alert-dialog`, `badge`, `button`, `card`, `checkbox`, `dialog`, `empty`, `field`, `input`, `label`, `native-select`, `popover`, `radio-group`, `separator`, `sheet`, `skeleton`, `sonner`, `switch`, `table`, `textarea`. Removed as unused: `dropdown-menu`, `select`, and `tabs` (deleted 2026-12-24; a list filter has no tab panels). The app uses `NativeSelect`, not a Radix `Select`.

## Bot messages preview and atomic variable chips

- Live preview data comes from the dashboard's real repositories: stay settings plus the stay's apartments and bookings loaded in parallel (`repositories.settings.get()`, `apartments.list()`, `bookings.list()`). Demo values are only fallbacks when real data is unavailable/empty. Long stay/apartment/guest names wrap in the preview bubble (`overflow-wrap: anywhere`).
- Preview values are rendered through shared formatters (`formatTimeAr`, `formatDateAr`, `formatSar`, `formatNights`), so numbers and times use Latin digits.
- Atomic token chips (`src/shared/botMessages.ts` + `BotMessagesSection.tsx`):
  - editor renders a transparent textarea over an `aria-hidden` mirror; the mirror renders `{{variable}}` occurrences as highlighted `.bot-token` chips and the saved/textarea value remains plain `{{name}}` text;
  - caret/selection snaps out of tokens (`snapCaretOutOfToken`), click/keyboard selection cannot enter the middle of a token;
  - Backspace/Delete on a token resolves atomically (`resolveTokenDeletion`): optional tokens are deleted whole; required tokens cannot be deleted and show the required-variable warning (plus `role="alert"` live wording);
  - `findVariableTokens` keeps token detection shared; tests live in `src/shared/botMessages.test.ts` and `src/modules/bot-messages/bot-messages.ui.test.tsx`.
- The chip mirror uses the existing sans font (not Thmanyah). `.bot-token` keeps its base `0.375rem` radius on desktop and is overridden to `12px` on mobile (`.bot-template-mirror`/`.bot-template-input` also `12px` on mobile, with `16px` text and `0.75rem 1rem` padding); textarea min-height stays 112px on desktop (`min-h-28`) so desktop layout is unchanged, and 5.5rem on mobile.

## Apartment availability calendar

- `ApartmentCalendar.tsx` renders a 30-day grid inside the apartment modal for blocking or reopening check-in nights.
- Each day is a real `button` with `aria-pressed` reflecting blocked state and an Arabic `aria-label` combining the date and status (available / closed).
- Past nights are disabled; upcoming nights toggle immediately in the draft and persist to `blockedDates` on save.
- Night cells are at least `44px` on mobile, wrap cleanly at 360px and use neutral disabled styling for unavailable dates.

## WhatsApp pairing screen

- `ConnectWhatsAppPage.tsx` polls the connection and settings every 4 seconds (plus focus/visibility refresh) and renders the live state badge (`data-testid="whatsapp-status-badge"`), with a disconnected alert offering relink.
- The pairing card mirrors WhatsApp Web with two methods: the scan-QR method (real scannable inline SVG generated by `qrcode-generator` in `PairingQr.tsx`, never a screenshot) and the phone-number pairing method (8-character pairing code shown in 8 separate boxes). Unavailable engine endpoints surface as typed unavailable errors; the dashboard never invents a QR payload, pairing code, or connected state.
- Numbered Arabic pairing instructions cover opening WhatsApp → linked devices, scanning or phone pairing, keeping the code private, plus the signed-in stay name and number.
- The dark status card uses lime numerals/badges consistent with the sidebar plan card and Account hero.

## Code splitting

- `src/App.tsx`: every screen route (`TodayPage`, `BookingsPage`, `ApartmentsPage`, `CoordinatorsPage`, `BotMessagesPage`, `ConnectWhatsAppPage`, `SettingsPage`, `AccountPage`) is `React.lazy()` loaded inside a route `Suspense` boundary with the shared `LoadingState`.
- `vite.config.ts`: Rolldown `codeSplitting.groups` extracts `react-vendor` (`react`, `react-dom`, `scheduler`) and a limited `vendor` group (`@remixicon/react`, `sonner`, `class-variance-authority`, `cn`, `clsx`, `tailwind-merge`, `@radix-ui/react-slot`); Radix dialog/radio stay in lazy route chunks.
- The app shell stays in the initial chunk; page code is fetched on demand, keeping individual chunks under the 500 kB warning threshold.

## shadcn/ui component mapping (2026-12-24)

shadcn/ui (radix-mira, olive, RTL) is the component base; Sahi tokens, Arabic RTL, Thmanyah headings, IBM Plex Sans Arabic body, lime/status palette, and the mobile scale above govern every primitive. No stock shadcn styling ships unadapted.

| Surface | shadcn primitive | Sahi adaptation |
|---|---|---|
| Desktop navigation | Sidebar pattern composed from semantic nav + Button/Badge/Separator | Approved 288px inline-start sidebar kept; no stock SidebarProvider (would change approved desktop geometry) |
| Mobile navigation | Custom bottom nav from semantic nav + Badge | 5 labelled destinations, safe-area, count badge hidden at zero/unknown |
| Today needs-action | Alert + Badge + Card list rows | WhatsApp disconnected = Alert with action; checking = muted Alert, never needs-action; connected = no card |
| Confirmation queue | Card + Badge + AlertDialog | Proof/amount/expiry together, sticky confirm, reject/cancel separated, no bulk confirm |
| Bookings filters | Filter buttons (`aria-pressed`) + Input search + Sheet (mobile) / Popover (desktop) + NativeSelect/RadioGroup fields + applied-filter chips | Search first; 7 status chips («الكل» first) scroll on mobile beside a pinned «فلاتر» button with count badge and wrap on desktop; advanced filters apply explicitly from the mobile bottom sheet («عرض النتائج (N)») and auto-apply in the desktop popover; applied filters render as removable chips with «مسح الكل»; desktop sort stays visible in the toolbar, mobile sort lives in the sheet |
| Bookings data | Table desktop / compact list rows mobile | Same filtered data, whole-row tap, load 20 then more |
| Booking detail | Sheet (inline-end/left in RTL) + Separator | Full-screen mobile 100dvh, 640px desktop, sticky header/footer, accessible title, Arabic close label |
| Confirm dialogs | AlertDialog | Destructive/irreversible only; busy/error behavior preserved |
| Forms/modals | Dialog sheet variant + Input/Label/NativeSelect/Switch/RadioGroup/Checkbox/Textarea | Full-screen sheet mobile, centered desktop, single column until lg |
| Calendar | Card + Badge legend + custom resource grid | Apartments x dates tape-chart; shadcn Calendar is a date picker and is not used as resource grid; sticky apartment column, contained scroll |
| Apartments | Card/CardFooter + Badge + Separator + Empty | Availability contained 7-column grid; entry secrets never on cards |
| Empty/loading/error | Empty + Skeleton + Alert | Distinct first-use/no-results/error/loading; unknown never renders as empty or zero |
| Feedback | Sonner toast + Alert | Transient success = toast; persistent fault = Alert |

## Narrow design-system improvement (2026-12-24)

- Arabic local text floor is 12px; essential decision metadata is 13-14px. Arabic letter-spacing is always zero.
- Primary actions and booking filters use 48px touch height on mobile; secondary targets are at least 44px.
- Booking status filters are buttons with `aria-pressed`, not Tabs without panels and not a ToggleGroup (a single ToggleGroup can be deselected to an empty value; a status filter must always have one). Desktop bookings remain a semantic table with caption and column scope; mobile remains compact rows.
- Bookings filter pattern (2026-12-24 audit): one status dimension of 7 chips («الكل» first, then «يحتاج إجراء», «بانتظار التأكيد» with count, «بانتظار الدفع», «مؤكد», «ملغي», «منتهي»); «يحتاج إجراء» is the single `needsAction` definition shared with Today. Date presets («كل التواريخ» / «وصول اليوم» / «مغادرة اليوم» / «نطاق مخصص») are a separate `preset` URL dimension inside the filters panel; the custom range is labelled «تاريخ الإقامة» with stay-overlap helper text, and legacy `chip=arrivals-today|departures-today` links parse onto the preset with `chip=all`. Mobile: search first, chips scroll beside the pinned «فلاتر» count button, the active chip is scrolled into view (`scrollIntoView({ inline: 'nearest' })`), advanced filters + sort edit a draft in a bottom Sheet and apply only via «عرض النتائج (N)» (live count; «إعادة تعيين» resets advanced filters only, keeping chip and search). Desktop: search, wrapping chips, visible sort `NativeSelect`, and a «فلاتر» Popover that auto-applies. Applied advanced filters (and a non-default sort) render as removable chips with «مسح الكل» back to defaults; chips and search stay live on both surfaces. The `PageHeader` description is hidden below `lg`. The calendar today column header carries `aria-current="date"`.
- Forms use the shadcn Field composition through `FormField`: label, control, description, and error are programmatically associated; required and invalid states are exposed.
- Static alerts are not assertive live regions. `role="alert"` is reserved for dynamic errors. Reduced-motion preferences disable non-essential animation.
- Standard desktop scale was approved by the owner on 2026-12-24 after preview: 36px default controls, 14px UI text, 24px badges, 17px card/dialog titles, 14px tables, 40px filters. Mobile scale below `lg` is unchanged.

## Professional polish + calendar tape chart (2026-12-24)

Research basis: shadcn composition/semantic tokens, Material 3 tonal surfaces
and state layers, Apple lists/sheets, NN/g operational-dashboard hierarchy and
table tasks, Airbnb/Cloudbeds/Mews day-board and tape-chart precedents, W3C
Arabic RTL. IA, status model, permissions, queue flow, fonts, colors, logo,
and approved mobile/desktop scales are unchanged.

- Page structure: eyebrow pill + balanced Thmanyah title + header divider;
  sticky glass desktop topbar with date pill; sidebar active item carries a
  lime edge marker; mobile bottom-nav active item is a filled pill.
- Surfaces: 16px card radius, token shadows (`--shadow-card/raised/overlay`),
  stronger interactive borders, white inputs, primary-button elevation,
  designed empty/loading/error states. Hover lift only on hover-capable
  devices; reduced-motion still wins.
- Iconography: Remix icons at consistent sizes; filter buttons carry the
  filter icon + label + count; bookings search carries a search icon;
  stat/more icon tiles are bordered surface tiles.
- Bookings toolbar is one white surface panel: search, status chips
  (pill, active elevated), visible desktop sort, filters Sheet/Popover.
- Calendar is a PMS tape chart: one stay = one spanning bar (guest, arrival/
  staying, nights, departure, status) with status color + pattern + text,
  never color alone. Sticky apartment column (tonight dot, district, nightly
  price) and sticky date header (weekday, large day number, month, today pill
  on a dark header, Saudi Fri/Sat weekend tint, per-date availability count
  with occupancy bar). Available nights are quiet dashed cells that reveal
  «متاحة» + plus on hover/focus (always visible on mobile) and open a seeded
  new booking. Toolbar shows range, legend; footer states the bar rule and
  same-day turnover. Mobile keeps the sticky apartment column, contained
  horizontal scroll, 52px bar targets, and hides the bar status line.

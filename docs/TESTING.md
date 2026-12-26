# Testing

## Test stack

- Vitest with jsdom and React Testing Library.
- `@testing-library/jest-dom` matchers.
- Tests live beside the code as `*.test.ts` / `*.test.tsx`.
- `vite.config.ts` enables global test APIs, jsdom environment, and `src/test/setup.ts`.
- `src/test/renderApp.tsx` renders the full app with local repositories and a fixed Riyadh date/time (`2026-12-19`, 10:00 Asia/Riyadh) for deterministic calendar behavior.
- `src/test/apiMock.ts` provides a fetch mock/router, seeded API DTO fixtures, and session helpers for API data-layer tests.
- `MemoryStorage` provides isolated storage for local repository and session tests.

## Current coverage map

| Area | Test files | What is proven |
| --- | --- | --- |
| App shell and permissions | `src/app/permissions.ui.test.tsx` | Reception read-only notice, hidden booking/confirm/resend/manual actions, hidden proof links, hidden owner-only Members/Settings/Bot messages/Connect WhatsApp navigation and direct-route fallback to Today, preserved safe pages including Account. |
| Auth | `src/modules/auth/auth.ui.test.tsx`, `src/data/api/authApi.test.ts` | Sahi login branding with Google and email-code actions and no password signup, Google callback error/cookie session handling, email-code send/type, cooldown resend, wrong/expired/rate-limited OTP states without showing codes, verified owner dashboard access, verified no-organization company creation (`stay`/`clinic`, no subscription data), invitation organization/role display, verified-identity requirement, accept/decline, wrong-email and expired/revoked states, owner member invite/list/revoke, reception member-management denial, multi-organization switcher validation and error state, session sign-out/revoke-other/revoke-all, platform-admin notice, and exact Better Auth endpoint/body contract mapping. |
| Account | `src/modules/account/account.ui.test.tsx` | Neutral undecided subscription pricing without founding terms or zero prices, display-only state, session status, payment notice. |
| Time utilities | `src/data/time.test.ts` | Asia/Riyadh day boundaries, date/time splitting, range validation, add days/months, nights and overlap helpers. |
| Formatters/validation | `src/shared/format.test.ts`, `src/shared/validation.test.ts` | Latin digits, Arabic dates/times/plurals, date-time formatting, phone/link/time validation, IBAN normalization/validation, coordinate pair/pin validation, alert-number comparison, free-text link rejection. |
| Bot message helpers | `src/shared/botMessages.test.ts` | Variable normalization/extraction, required-variable warnings, atomic token deletion/caret snapping, exact 11-key Stay catalog, `booking_received` required booking-id/amount/deadline variables, payment template required amount/deadline/transfer variables, filled previews including hold/transfer values, and explicit empty location overrides without sample fallback. |
| API data layer | `src/data/api/apiRepositories.test.ts`, `src/data/api/contract.test.ts` | Frozen DTO contract fields (`ownerAlertNumber`, `alertPhoneConfigured`, `holdExpiresAt`, `paymentStatus`, `confirmationDelivery`, `locationUrl`, `photoUrl`, `iban`, `bankName`, `accountName`, `qrStatus`), canonical QR enum plus legacy `available`/`none` normalization, configured alert draft vs effective recipient and fallback-write guard, engine spelling `awaiting-payment`, manual booking default status omission and explicit confirmed status, required location URL and photo upload, subscription neutral fallback, Stay settings without establishment location/maps fields in DTOs/write bodies, trimming/write bodies, entry-detail defaults/errors, reception 403/no-request/secret stripping, owner resend and writes, error mapping, session storage, WhatsApp unavailable/error propagation. |
| Local repositories | `src/data/local/localRepositories.test.ts` | Seed data, apartment/coordinator CRUD and guards, coordinate validation/persistence, entry-detail persistence/clearing/legacy snapshot normalization, booking validation/conflicts/confirm/cancel, manual confirmed vs awaiting fields, resend delivery state, configured alert draft/fallback clear without writing fallback, legacy establishment location/maps fields stripped from snapshots, transfer save/reload validation, bot-template migration preserving valid custom and resetting invalid required (including `booking_received` amount/deadline), bot-message overrides, WhatsApp pairing/status, atomic mutation rollback. |
| Apartments | `src/modules/apartments/apartmentValidation.test.ts`, `apartments.ui.test.tsx` | Required/invalid fields, optional own location link, coordinate validation/incomplete-invalid fallback, own pin/text/neither precedence without another-apartment or establishment fallback, entry-detail trimming/limits/Arabic errors, create/edit/reload/clear entry details, card privacy, availability calendar blocking. |
| Bookings | `src/modules/bookings/bookingRules.test.ts`, `bookings.ui.test.tsx`, `src/app/bookingMobileLayout.test.ts` | Quotes, validation, blocked dates, overlap rules, sorting, availability calendar, Today sections, default awaiting manual booking vs explicit confirmed manual booking, search/filter (7-chip order with «الكل» first, needs-action semantics shared with Today, date `preset` param with legacy chip mapping and custom stay-overlap range, mobile bottom-sheet explicit apply with live count and reset-advanced-only, desktop popover auto-apply with Escape/focus return, applied-filter chips with per-chip removal and «مسح الكل», active-chip scrollIntoView, search-first order, visible desktop sort), expired distinct from cancelled, one clear booking status per row/card, non-overlapping mobile status flow/desktop guards, accurate sent/pending/failed/not-sent delivery labels, owner resend, payment proof, confirm/cancel. `src/modules/bookings/bookingFilters.test.ts` covers the filter contract units; `src/app/designSystem.test.ts` covers the desktop focus-ring 3:1 contrast, action-link/switch-row touch targets, RTL popover, hidden-below-lg page description, calendar `aria-current="date"`, and the deleted `tabs.tsx`; the settings UI test covers whole-row switch-label toggling. |
| Coordinators | `src/modules/coordinators/coordinatorValidation.test.ts`, `coordinators.ui.test.tsx` | Required fields/phone validation, assignment validation/normalization, add/edit/delete guards. |
| Bot messages UI | `src/modules/bot-messages/bot-messages.ui.test.tsx` | Live preview from repositories, new engine default templates, missing booking-apartment preview shows no location and never falls back to `apartments[0]`, `booking_received` amount/deadline required-variable warnings, payment required-variable warnings (amount/deadline/transfer), save, reset confirmation. |
| Settings | `src/modules/settings/settingsValidation.test.ts`, `settings.ui.test.tsx` | Stay settings validation without establishment location/maps fields or validation, phones/times, configured alert draft empty when unset and never saving `ownerPhone` fallback, alert validation/fallback/business-number warning, structured IBAN/bank/account validation and missing-transfer visibility, free-text compatibility, deduplication, read-only WhatsApp display, dirty tracking, save/reload/reset. |
| WhatsApp linking | `src/modules/whatsapp/connect-whatsapp.ui.test.tsx` | Connected state without relink actions, disconnected relink/create-QR actions, unknown and `not_connected` states preserved with create-QR action and auto-retry, reception without QR/pairing/relink actions, real-engine legacy `available` payload rendering QR, pending unknown status with valid payload rendering QR, QR waiting gap with auto-retry and no error banner, QR generation, pairing code grouping/copy/replacement, unavailable and error states, connecting timeout and retry, polling stop. |

## Test counts

Current baseline: **26 test files, 207 tests**. Update this section when tests are intentionally added or changed. CI reports exact counts on every run.

## Test quality rules

- Keep behavior, accessibility, form, booking, linking-state, and entry-detail tests.
- Do not delete, skip, hide, or weaken tests to make a change pass.
- Update an existing test only when it asserts an outdated contract, and report each rewritten/removed test with its replacement coverage.
- Prefer accessible queries (`getByRole`, `getByLabelText`, `within(region)`) and assertions on user-visible outcomes/state over raw DOM structure or exact full-sentence copy.
- Keep exact copy assertions where the exact wording is the controlled contract (for example required labels/notices or validation messages in validation unit tests). In UI integration tests, prefer key phrases or regexes where the point is behavior rather than editorial copy.
- Avoid brittle ordering assertions unless order is the behavior under test (for example booking sort order).
- Use deterministic fixture dates and Asia/Riyadh time helpers.
- Never use real credentials, tokens, phone numbers, entry codes, or Wi-Fi passwords in tests, fixtures, snapshots, or reports. Use obviously fake `TEST-ONLY` placeholders for sensitive fields.

## Specialized-run verification

When a run touches a specialized area:

- **Entry details/privacy:** verify create, edit, reload, clear, trimming, validation errors, tenant/owner behavior, no unrelated-screen exposure, and no guest-message leakage in engine tests when applicable.
- **WhatsApp linking:** verify connected, connecting, pending, disconnected, unknown, and `not_connected` states; canonical `qrStatus` values with legacy `available`/`none` normalization; pending valid payload always renders QR; owner create-QR/relink actions in unknown/disconnected without mislabeling unknown as disconnected; QR waiting auto-retry; QR and pairing-code paths; copy/replacement; timeout; network/engine errors; polling stop; reception hiding/gating and no actions; and that unavailable endpoints never produce fake data.
- **Booking/payment:** verify validation, blocked dates, overlap/conflict behavior, engine-spelled awaiting-payment/confirmed/cancelled/expired status mapping, one clear booking status, non-overlapping mobile card layout, hold/payment/delivery visibility with booking-keyed sent/pending/failed/not-sent labels, resend owner-only truth, default manual request omits status while explicit confirmed sends it, filters, and calendar availability.
- **Auth/permissions:** verify owner paths, reception safe read-only pages, hidden owner-only route/nav and direct-route fallback, 403/no-request gates, entry-secret/proof/QR stripping, unauthenticated, and platform-admin behavior.
- **Shared UI/mobile:** preserve desktop styling and verify the documented mobile scale rules without screenshots. Use CSS tokens, computed structure, and accessible roles/labels.

## No-screenshot rule

Do not create, save, attach, or commit screenshots in tests, reports, or pull requests. Verification is automatic and text-based.

## Commands

```bash
npm ci
npm run typecheck
npm test
npm run build
node scripts/secret-scan.mjs
```

Optional focused runs during development:

```bash
npm run test:watch
npx vitest run src/modules/whatsapp/connect-whatsapp.ui.test.tsx
npx vitest run src/modules/apartments/apartments.ui.test.tsx
```

The full CI sequence is defined in `.github/workflows/ci.yml`. Secret scan findings print rule names and paths only; never add logging that prints matched secrets.

## Changing tests

1. Read the existing tests for the touched area.
2. Add coverage for the new behavior or regression first where practical.
3. Rewrite only assertions that are brittle without losing the behavior they prove.
4. Run the full suite and production build.
5. In the final report, list any removed or rewritten tests and the replacement coverage, plus exact pass/fail/skip counts.

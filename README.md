# SAHI STAY Dashboard

Arabic-first, RTL daily operations dashboard for the SAHI STAY apartment-booking business. It lets a Stay owner or reception account review today's arrivals and departures, manage bookings and payment confirmations, maintain apartments and coordinators, edit bot reply templates, connect WhatsApp, and view Stay settings, subscription details, and account status.

The application is a React, TypeScript, Vite, and shadcn/ui front end. It talks to the SAHI STAY engine through an authenticated JSON API, or to an explicitly enabled local demo repository for offline demos and tests. Arabic is the dashboard user language and layout direction; code, comments, tests, CI, and documentation are in English.

## Branch lineage (S90, 2026-12-26)

`main` carries the approved design-system lineage (`3c1ffdb`) plus the account interfaces and mobile menu work merged in S90. The rejected professional-UI experiment (`fdf9500`) is preserved only on `experiment/professional-ui-2026-12-24` and must not return to `main` without a new approved run. Verification at merge: typecheck pass, Stay tests 214/214.

## Documentation

- [DESIGN.md](DESIGN.md) — approved desktop design, shared mobile scale, typography, RTL, colors, access patterns, and code splitting.
- [AGENTS.md](AGENTS.md) — working rules for future developers and agents.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — routes, modules, data layer, engine contract, authentication, privacy, and WhatsApp linking states.
- [docs/OPERATIONS.md](docs/OPERATIONS.md) — local setup, configuration binding names, verification commands, CI, known-good baseline, rollback, and deployment boundaries.
- [docs/TESTING.md](docs/TESTING.md) — test strategy, quality rules, specialized-run guidance, and verification expectations.

## Requirements

- Node.js 26.12.0 matches the repository's verified dependency cache and GitHub Actions workflow.
- Vite 8 requires Node.js 20.19+ or 22.12+; use the CI-pinned version for reproducible verification.
- npm with the committed `package-lock.json` (`npm ci` for clean installs).

## Local setup

```bash
npm ci
npm run dev
```

Open the local Vite URL printed by the command. By default the app uses the engine API and presents the login screen. Set the documented Vite environment names in a local `.env` file when needed; never commit real credentials or `.env` files.

To run the offline local demo instead, opt in explicitly with the local-data environment flag described in `.env.example`. The local demo seeds a Stay dataset in `localStorage` and persists edits only in that browser storage. Production behavior must remain on the engine API.

## Routes and modules

Routes use hash URLs so the production build can be hosted as a static site.

| Route | Screen | Module | Purpose |
| --- | --- | --- | --- |
| `#/today` | Today | `src/modules/bookings/` | Needs action first (confirmation queue, unpaid holds, failed confirmation delivery, WhatsApp health), then arrivals, departures, staying guests, concise tonight occupancy, and owner manual booking. |
| `#/confirmation` | Awaiting confirmation | `src/modules/bookings/` | Owner-only payment-proof review queue with count, oldest claimed first, proof beside expected amount/dates, sticky confirm, reject-proof with reason, skip, and next pending item after each decision. No bulk confirmation. |
| `#/calendar` | Calendar | `src/modules/calendar/` | Apartments versus 14 dates; confirmed, awaiting-confirmation, awaiting-payment hold, blocked, and available are visually distinct; cancelled/expired hidden. |
| `#/bookings` | Bookings | `src/modules/bookings/` | Full searchable/filterable register (needs-action default, status chips, apartment/coordinator/source/date filters, URL state), one clear status per row, booking detail drawer (desktop side / mobile full-screen) with proof viewer that refreshes expired signed links, and manual booking. Owner-alert deep links `#/bookings/<id>` open the exact booking after login. |
| `#/apartments` | Apartments | `src/modules/apartments/` | Apartment details, own location pin/text/neither (no establishment or other-apartment fallback), nightly price, entry-detail fields, availability calendar, and guarded delete. |
| `#/coordinators` | Coordinators | `src/modules/coordinators/` | Coordinator details, assigned apartments, add/edit/delete, and booking guard. |
| `#/bot-messages` | Bot messages | `src/modules/bot-messages/` | Bot reply templates, atomic variable chips, live preview, save, and reset. |
| `#/connect-whatsapp` | Connect WhatsApp | `src/modules/whatsapp/` | Live connection status, QR and phone pairing, post-connection guidance, and retry/timeout states. |
| `#/members` | Members | `src/modules/members/` | Owner-only reception invitations by email, member and role list, and revoking reception access. |
| `#/settings` | Settings | `src/modules/settings/` | Stay information without establishment location fields, support phone, editable owner alert number with fallback/business-number warnings, check-in/out times, structured transfer fields plus compatible free text, staff-handoff switch, and one-line WhatsApp status link row. |
| `#/account` | Account | `src/modules/account/` | Session state, display-only subscription summary with neutral undecided pricing (no founding terms or zero prices), and payment notice. |
| `#/sessions` | Sessions | `src/modules/sessions/` | Current session summary, sign out, revoke other sessions, and revoke all sessions. |

Invitation links use `#/invitation/<invitationId>` (also accepts `/invite/<invitationId>`), stay visible through sign-in, and require a verified identity before showing the invitation's organization and role.

Shared UI primitives live under `src/components/`, app shell and providers under `src/app/`, repositories and API mapping under `src/data/`, and shared formatters, validation, labels, and bot-message helpers under `src/shared/`.

## Data, authentication, and privacy

- All Stay-domain reads and writes go through the `Repositories` bundle in `src/data/repositories/`. UI modules do not call `fetch` directly.
- Production identity uses the core Better Auth layer: verified Google or verified email OTP only (6-digit code, no public password signup or reset UI). The session bearer token is stored in `sessionStorage` only; Better Auth cookies are used only for the Google callback exchange. Every boot re-resolves the user, memberships, active organization, and server-derived role. Verified users with no organization create a company (furnished apartments `stay` or clinic `clinic`) through `POST /api/auth/company/sign-up` without creating subscription or trial data. A user with more than one organization gets a server-validated organization switcher (`POST /api/auth/organization/set-active`). Invitations require a verified identity and show organization and role before accept or decline.
- Owner accounts can edit Stay data, manage WhatsApp links, and manage reception members (`#/members`); reception accounts are read-only on the safe pages (Today, Bookings, Calendar, Apartments, Coordinators, Account, Sessions, More), cannot create/confirm/cancel/resend/reject bookings, view entry secrets, bank details, or payment proofs, cannot open member management (`#/members` falls back to Today), and do not see or open the owner-only Awaiting confirmation, Settings, Bot messages, or Connect WhatsApp routes; platform-admin accounts see a dedicated notice instead of the Stay dashboard.
- Apartment entry-detail fields are optional, trimmed at save boundaries, and preserved exactly inside the value. Empty means not provided. Access codes and Wi-Fi passwords are maintained only in the owner apartment edit form and are never rendered on apartment cards or unrelated screens; reception receives safe blanks from the engine and the dashboard also strips them client-side.
- The dashboard stores and edits entry details only; guest entry-detail delivery is handled by the engine scheduling contract and is not triggered by dashboard code.
- Stay settings expose `ownerAlertNumber` as the effective alert recipient (configured alert phone or read-only `ownerPhone` fallback) and `alertPhoneConfigured` from the frozen contract. The editable draft is bound only to the configured alert phone and starts empty when unset, so saving never writes the fallback owner number back as a configured alert number. The owner sees fallback and business-number warnings. Structured transfer fields (`bankName`, `accountName`, `iban`) validate and normalize while preserving the legacy free-text `paymentInstructions` fallback; missing structured fields are visible to the owner.
- Bookings expose `holdExpiresAt`, `paymentStatus`, `confirmationDelivery`, `paymentClaimedAt`, owner-only `paymentProofExpiresAt`, and detail-only owner-only `paymentProofKind`/`paymentProofMimeType`/`paymentProofReceivedAt`; proof review is owner-only, reject-proof (`POST /api/bookings/:id/reject-proof` with a 3-500 character reason, no links) returns the booking to awaiting payment and messages the guest, and booking detail (`GET /api/bookings/:id`) mints a fresh signed proof URL. Bookings also expose and an `expired` status distinct from `cancelled`; owners can resend confirmation and explicitly create confirmed manual bookings. Manual booking requests omit `status` for the default awaiting-payment flow and send `status: 'confirmed'` only when explicitly selected. Booking rows/cards show one booking status; confirmation delivery is booking-keyed with accurate `sent`/`pending`/`failed`/`not_sent` labels, and resend keeps this booking’s delivery truth.
- Apartment location belongs only to that apartment and is a required Google Maps `locationUrl`; the form blocks empty or invalid links with a clear error, and WhatsApp sends that URL as text only. Display never falls back to another apartment or an establishment location. Stay settings no longer include establishment location or Google Maps fields/validation. Each apartment may have one dashboard photo (JPG/PNG/WebP, max 1.5 MB) uploaded inside the add/edit form with preview and remove; it is shown on the apartment card.
- WhatsApp linking states and errors come from the engine. Canonical `qrStatus` values are `connected`, `waiting`, `disconnected`, and `unknown`; the mapper defensively normalizes legacy `available` to `waiting` and `none` to `disconnected`. A pending connection with a valid QR payload always renders that QR even if `qrStatus` is unknown, while genuine `unknown` status stays honest, never labeled disconnected, and gives owners a create-QR action with automatic retry. Disconnected/`not_connected` states expose relink/create-QR actions, and QR regeneration gaps show waiting with automatic retry instead of an engine-error banner. Reception sees no QR/pairing/relink actions. The dashboard never invents a QR payload, pairing code, or connected state when endpoints are unavailable.
- Subscription pricing is not hardcoded. The dashboard only shows positive amounts returned by the engine and displays neutral undecided labels (no founding terms and never `0`) for plan lock/upfront/extra fee values the engine has not decided.
- Bot message defaults and variable catalogs mirror the engine Stay catalog; `booking_received` requires the booking id, amount, and payment-deadline variables, and `payment_reminder` requires amount, deadline, and transfer-details variables. Preview location/maps variables come only from the preview apartment matched to its booking; if the booking apartment is missing, preview shows no location and never falls back to the first apartment or establishment. Local snapshots refresh stale defaults, preserve valid owner-customized text, and reset overrides that violate required or allowed variables.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full API contract and state behavior.

## Quality and CI

```bash
npm run typecheck        # strict TypeScript build check
npm test                 # full Vitest suite
npm run build            # production build into dist/
npm run preview          # preview the build locally
```

GitHub Actions runs on pushes to `main` and pull requests targeting `main` with read-only repository permissions, bounded timeout, and superseded-run cancellation. It installs with `npm ci`, runs typecheck, the full test suite, the production build, the secret scan, and the changed-file scope report. Any failed step fails CI. CI never deploys.

## Deployment boundary

Production deployment is a separate, explicit release action. It is never performed by this repository's CI workflow. Build the static artifact with `npm run build` and deploy `dist/` only through the approved hosting process; no deployment credentials or secrets belong in this repository.

For configuration binding names, known-good baseline, and rollback steps, see [docs/OPERATIONS.md](docs/OPERATIONS.md).

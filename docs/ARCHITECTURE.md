# Architecture

## Overview

SAHI STAY Dashboard is a client-side React application built with TypeScript, Vite, Tailwind CSS, shadcn/Radix-style primitives, and a repository-driven data layer. The app is Arabic-first and RTL. It is designed as a modular monolith: screens own their forms, validation, and presentation, while data access is isolated behind repository interfaces.

The production path authenticates against the SAHI STAY engine and uses the HTTP API. An explicit local-data flag switches to a seeded, browser-storage-backed demo implementation for offline demos and tests. Both paths satisfy the same repository interfaces.

## Application shell and modules

```
src/
  App.tsx                 RTL root, auth gate, lazy route rendering
  app/                    App shell, auth/data/toast providers, hash routing, query hooks
  components/             Shared accessible UI primitives and layout components
  modules/
    auth/                 Login, email code, company creation, invitation acceptance, organization switcher/chooser, platform-admin notice
    members/              Owner-only reception invitations, member roles, revoke access
    sessions/             Sign out, revoke other sessions, revoke all sessions
    bookings/             Today, bookings list, manual booking, rules/validation
    apartments/           Apartment list, form modal, availability calendar, validation
    coordinators/         Coordinator list, form modal, validation
    bot-messages/         Template list, atomic variable editor, live preview
    whatsapp/             Connection status, QR/phone pairing, instructions, retry states
    settings/             Stay settings form and validation
    account/              Session and subscription details
  data/
    types.ts              Domain types and repository capabilities
    repositories/         Repository interfaces and Repositories bundle
    api/                  API client, DTO types, mappers, API repositories, errors
    local/                Local database snapshot and demo repositories
    seed.ts               Demo Stay seed data
    time.ts               Asia/Riyadh date/time helpers
  shared/                 Formatters, labels, validation, bot-message helpers
  index.css               Design tokens, RTL/mobile scale, component styles
```

### Routing

Routes are hash paths defined in `src/app/routes.ts`: `#/today`, `#/confirmation`, `#/bookings`, `#/calendar`, `#/apartments`, `#/coordinators`, `#/bot-messages`, `#/connect-whatsapp`, `#/settings`, `#/account`, and `#/more` (plus owner-alert deep links `#/bookings/<bookingId>`, which survive login and open the exact booking/proof). Every route screen is loaded lazily with `React.lazy` inside a shared `Suspense` loading boundary. `src/App.tsx` sets `dir="rtl"` and updates the document title from the active route label. `canAccessRoute` treats `confirmation` as owner-only (`updateBookingStatus`), `connect-whatsapp` as owner-only (`manageWhatsAppLinking`), and `bot-messages`/`settings` as owner-only (`editSettings`): reception navigation hides those links/groups and direct navigation falls back to the safe `#/today` route, while Today, Bookings, Calendar, Apartments, Coordinators, Account, and More remain available read-only safe pages. Desktop sidebar groups and the mobile bottom bar share names/order from `src/app/navigation.ts` (owner: Today, Confirmation with count badge, Bookings, Calendar, More; reception: Today, Bookings, Calendar, Apartments, More). The confirmation badge is absent while loading or on error, never a false zero.

### State and data flow

- `DataProvider` supplies the active `Repositories` bundle and an invalidation counter.
- `useRepoQuery` loads data from repositories and reloads when invalidated.
- Mutations update a repository, then call `invalidate()` so affected pages refresh.
- Toasts surface Arabic success and error feedback. Domain errors are normalized to short Arabic messages in `src/data/api/errors.ts`.
- Local repositories operate on a cloned snapshot and only commit the snapshot after a successful mutation, so failed writes leave prior data intact.

## Authentication and roles

- Identity uses the core Better Auth endpoints under `/api/auth/*`: verified Google (`POST /api/auth/sign-in/social`), verified email OTP (`POST /api/auth/email-otp/send-verification-otp` with `type: "sign-in"`, then `POST /api/auth/sign-in/email-otp`), sessions (`GET /api/auth/get-session`, `POST /api/logout`, `POST /api/auth/revoke-other-sessions`, `POST /api/auth/revoke-sessions`), and organizations (`GET /api/auth/organization/list`, `POST /api/auth/organization/set-active`, `GET /api/auth/organization/get-active-member-role`). Public password signup is not implemented in the UI.
- The session bearer token is stored in `sessionStorage` under a versioned key; it is never stored in `localStorage`. `ApiClient` adds the bearer token, sends credentials for the Google cookie callback exchange, parses JSON and Better Auth `code`/`message` errors into typed `ApiError` codes, and triggers logout handling on authenticated `401` responses.
- Every authentication boot or sign-in resolves the current user, verified status, memberships, active organization, and membership role (`owner` or `reception`) from the engine. The UI never sends a trusted role or tenant id; `POST /api/auth/company/sign-up` sends only `companyName` and `sector` (`stay` or `clinic`), member invitation sends only `{ email }`, and revocation sends only `{ memberId }`.
- Verified users with no organization see company creation; company creation creates no subscription, trial, price, payment, or WhatsApp data. Users with more than one organization see the server-validated organization switcher. Invitation links (`#/invitation/<id>`) stay visible through sign-in, require a verified identity, show organization and role, and use the Better Auth accept/reject invitation endpoints. Expired, revoked/cancelled, and wrong-email invitations show clear Arabic error states; the available Better Auth invitation lookup returns the same not-found state for expired and non-pending invitations, so those are presented as one combined expired/revoked state.
- `owner` can perform Stay writes (apartments, coordinators, settings, booking status including resend-confirmation, manual bookings, bot messages), manage QR/pairing linking, and manage reception members at `#/members` (`GET /api/members`, `POST /api/members/invite`, `POST /api/members/revoke`).
- `reception` is read-only on the safe pages (Today, Bookings, Apartments, Coordinators, Account, Sessions). The owner-only Members, Connect WhatsApp, Bot messages, and Settings routes and navigation entries are hidden, and direct navigation falls back to Today. Booking create/confirm/cancel/resend, apartment/coordinator/settings/bot writes, member management, and QR/pairing actions are blocked client-side without a network request. The engine also enforces these 403 responses, blanks entry secrets and payment proof links for reception, and sanitizes QR/pairing payloads; the dashboard independently strips entry fields and QR/pairing payloads in the reception API repositories. Reception cannot access entry secrets, proof links, member management, or QR/pairing content.
- `platform_admin` sessions receive a dedicated notice and cannot enter the Stay dashboard.
- Write capability flags (including `manageMembers`) are exposed through `capabilities` so pages can render read-only states consistently.

## Engine API contract

The dashboard contract lives in `src/data/api/types.ts` and is mapped to domain models in `src/data/api/mappers.ts`.

### Endpoints used by the dashboard

| Area | Method and path | Notes |
| --- | --- | --- |
| Auth | `POST /api/login`, `POST /api/logout` | Login returns token, role, and Stay id; logout revokes session. |
| Stay settings | `GET /api/stay`, `PUT /api/stay` | Owner writes. Contract includes effective `ownerAlertNumber`, read-only `ownerPhone` fallback, configured-alert flag `alertPhoneConfigured`, `bankName`, `accountName`, `iban`, and legacy `paymentInstructions`; read-only WhatsApp/business fields are never sent in update bodies. |
| Apartments | `GET /api/apartments`, `POST /api/apartments`, `PUT /api/apartments/:id`, `DELETE /api/apartments/:id` | Owner writes only; list/create/update use the apartment contract below. |
| Bookings | `GET /api/bookings`, `GET /api/bookings/:id`, `POST /api/bookings`, `POST /api/bookings/:id/confirm`, `POST /api/bookings/:id/cancel`, `POST /api/bookings/:id/resend-confirmation`, `POST /api/bookings/:id/reject-proof` | Owner writes only; detail mints a fresh signed proof URL and carries owner-only proof kind/mime/received-at; reject-proof body is `{ reason }` (3-500 chars, no links) and returns the booking to awaiting payment; manual booking request omits `status` by default and sends `status: 'confirmed'` only for an explicitly confirmed booking. The confirmation queue predicate is frozen: `status === 'awaiting-payment' && paymentStatus === 'claimed'`, sorted by `paymentClaimedAt` ascending with nulls last. |
| Coordinators | `GET /api/coordinators`, `POST /api/coordinators`, `PUT /api/coordinators/:id`, `DELETE /api/coordinators/:id` | Owner writes only. |
| Bot messages | `GET /api/bot-messages`, `PUT /api/bot-messages/:key`, `DELETE /api/bot-messages/:key` | Per-Stay template overrides; owner writes only. |
| Subscription | `GET /api/subscription` | Stay subscription status and server-provided amounts only; undecided terms are shown neutrally. |
| WhatsApp linking | `GET /api/whatsapp-link/status`, `POST /api/whatsapp-link/qr`, `POST /api/whatsapp-link/pairing-code` | Read-only status for reception without QR/pairing payloads; owner-only linking actions. |

### Apartment DTO

The apartment contract includes the existing Stay fields plus optional entry-detail fields:

- Identity and location: `id`, `stayId`, `name`, `city`, `district`, optional `locationUrl`, `createdAt`.
- Display precedence is per apartment only: valid coordinates render that apartment's pin, otherwise its own non-empty `locationUrl` renders the text link, otherwise neither is rendered. Invalid/null/partial coordinate pairs never produce a pin, and display never falls back to another apartment or establishment location.
- Coordinates: optional `latitude` and `longitude`; only a complete finite in-range pair is kept.
- Stay details: `pricePerNightSar`, `maxGuests`, `bedrooms`, `bathrooms`, `notes`, `blockedDates`.
- Entry details: `unitNumber`, `buildingOrFloor`, `entryMethod`, `accessCode`, `parkingInstructions`, `wifiNetworkName`, `wifiPassword`, `additionalEntryInstructions`.

Write bodies always send all entry-detail fields as trimmed strings and explicit coordinates (`number` or `null`); an empty string clears a field. Incoming DTOs treat missing entry-detail fields/coordinates from older engines as empty/null so existing deployments remain compatible. Server validation limits are: unit number 30 characters, building/floor 120, entry method 500, access code 100, parking instructions 500, Wi-Fi network name 100, Wi-Fi password 100, additional instructions 1000. Values are trimmed only at the edges; internal Arabic and Latin text is preserved. Invalid values return field-specific error codes that do not echo the submitted value. Invalid coordinates return `invalid_coordinates`.

### Stay settings DTO
- Editable draft fields: `name`, `city`, `description`, `supportPhone`, `alertPhone` (configured alert number, empty when unset), `checkInTime`, `checkOutTime`, `paymentInstructions`, `bankName`, `accountName`, `iban`, `staffHandoffEnabled`. Establishment `location`/`mapsUrl` are not part of Stay settings, validation, or write bodies.
- Read-only operational: `ownerPhone` fallback, `ownerAlertNumber` effective recipient (`configured alert phone || ownerPhone`), `whatsappStatus`, and `whatsappNumber`.
- `alertPhoneConfigured` from the frozen contract is authoritative for whether a configured alert phone exists. The editable draft binds only to the configured value and stays empty when unset; saving submits that draft and never copies the fallback `ownerPhone` into the configured alert number. The dashboard warns when the effective alert number matches the known linked business number.
- IBAN is optional, normalized by removing spaces/hyphens and uppercasing, and validated as 2 letters + 2 digits + 11-30 alphanumerics (max 34). Bank/account names are trimmed and capped at 120 characters. Missing structured transfer fields are shown to the owner. Free-text `paymentInstructions` remains supported and can be used alone or alongside structured fields.

### Booking DTO
- Statuses map exactly using engine spelling: `awaiting-payment`, `confirmed`, `cancelled`, and `expired` separately (never collapsed into cancelled).
- Payment state: `paymentStatus` (`unpaid`, `claimed`, `paid`), `holdExpiresAt` for temporary holds, and `confirmationDelivery` (`sent`, `pending`, `failed`, `not_sent`, or null when not applicable).
- Owner-only `resend-confirmation` returns the booking with current `confirmationDelivery`; the dashboard displays delivery state and exposes resend only to owners.
- Manual booking creation omits `status` for the default awaiting-payment flow and sends explicit `status: 'confirmed'` only when the owner selects it. No manual proof upload was added.
- Booking list/card UI exposes a single booking status per booking (cancelled no longer duplicates a second status badge in actions), and mobile booking cards flow status metadata above the guest details without absolute overlap; desktop table layout at 1280px is unchanged.
- Confirmation delivery is displayed from the booking-keyed engine field: `sent` never renders as `not_sent`, `pending`/`failed` keep their accurate Arabic labels, and resend updates only that booking's delivery state.

### Bot template catalog
Dashboard `src/data/botMessages.ts` matches the engine Stay bot keys, default templates, variable catalogs, and required variables. `booking_received` requires booking id (`رقم_الحجز`), amount (`المبلغ_المطلوب`), and payment deadline (`مهلة_الدفع`); `payment_reminder` requires booking id, amount, deadline, and transfer details (`بيانات_التحويل`), and their default templates contain them. Preview context supplies live stay/apartment/booking/transfer/hold values plus safe sample fallbacks for every allowed variable; location/maps variables come only from the preview apartment matched to the preview booking; when the booking apartment is missing, preview shows no location and never falls back to the first apartment or establishment. Local snapshot reconciliation refreshes stale defaults, preserves owner-customized templates when all variables remain allowed and required variables are present, and resets overrides that violate required/allowed variables.

### Error mapping

`ApiError` carries HTTP status and engine error code. `toArabicErrorMessage` converts error codes to concise Arabic messages, including apartment entry-detail validation codes, network failure, unauthorized/forbidden states, booking conflicts, blocked dates, template validation errors, and unavailable WhatsApp-link endpoints. Errors never include access codes, Wi-Fi passwords, tokens, or other submitted values.

## Apartment entry-detail privacy

Entry-detail fields exist so an owner can maintain the information a confirmed guest will receive after confirmation. The dashboard stores and edits them only:

- The apartment form modal prefills entry-detail fields for editing and shows a short Arabic note that details are sent only after booking confirmation.
- Access code and Wi-Fi password inputs are owner-editable in that modal with browser autocomplete disabled and LTR display for code-like values. They are never rendered on apartment cards, booking views, bot-message previews, or unrelated screens.
- The dashboard sends values only to the Stay-scoped authenticated engine API through the owner-only apartment update/create path. The engine blanks all entry detail fields for reception, and the reception API repository also strips them client-side.
- Tests use obviously fake `TEST-ONLY` placeholders. Never put real codes or passwords into tests, fixtures, documentation, logs, or reports.
- The dashboard does not trigger or format guest entry-detail delivery; that belongs to the engine scheduling contract.

## WhatsApp linking states

`ConnectWhatsAppPage` derives a single visible state from the engine connection DTO and local interaction state:

- `connected`: shows a connected badge, status explanation, phone/connected time when available, and owner post-connection test instructions. QR, pairing code, and relinking controls are hidden.
- `connecting`: shows an explicit connecting state and cancels polling display after a 120-second timeout; retry returns to the QR/relink display rather than pretending to be connected. If status fails during connecting, an explanatory error with retry is shown.
- `pending`: shows the QR region whenever a valid QR payload exists, even if `qrStatus` is `unknown`, so a real payload always renders. Otherwise it shows the phone-pairing panel when a pairing code exists. During a QR regeneration gap (`qrStatus: 'waiting'` with no QR yet), it shows waiting text with automatic polling retry rather than an engine-error banner. Pairing codes are credential-like, normalized to 8 alphanumeric characters, displayed grouped as `XXXX-XXXX`, copyable, and replaceable with a new code.
- `unknown` (including normalized `not_connected`): preserved as unknown and never shown or labeled as disconnected; the page shows an honest unknown-state notice, keeps auto-refreshing, and gives owners a create-QR action (with a read-only note for non-owners) so linking can start without inventing state.
- `disconnected`: shows honest disconnected messaging plus owner relink/create-QR actions. Unavailable/unsupported engine responses (404/405/501) become a typed unavailable error instead of fake data; network/status failures show an explicit error with retry.
- Reception cannot open this owner-only route (navigation is hidden and direct navigation falls back to Today). The page also defensively hides QR/pairing regions, tabs, codes, payloads, and linking instructions, and repository reads strip payloads.
- `qrStatus` canonical values are exactly `connected`, `waiting`, `disconnected`, and `unknown`. The API mapper and local snapshot normalization defensively normalize legacy engine `available` to `waiting` and `none` to `disconnected` during the transition; unrecognized values stay `unknown`.
- Polling runs every 4 seconds while not connected/unknown, refreshes on focus/visibility, and stops once connected. No state is invented locally.

## Local demo mode

When the local-data flag is explicitly enabled, `createLocalRepositories` seeds the demo Stay into `localStorage` under a versioned snapshot key. The snapshot includes Stay settings (including configured alert draft and owner-phone fallback), apartments (including coordinates and entry details), coordinators, bookings (payment/delivery/hold state), subscription (neutral undecided pricing), bot-message overrides, and WhatsApp connection/QR state. Snapshot normalization fills fields missing from older saved snapshots with safe empty/default/null values, drops legacy establishment location/maps fields, keeps the alert draft empty whenever no configured alert exists, derives the effective alert recipient from configured-or-fallback, validates coordinate pairs, and reconciles bot templates as described above. Local mode is for demos and tests only; production must use the engine API.

## Shared design system

`DESIGN.md` is the source of truth for approved desktop styling, RTL behavior, typography, color tokens, and the shared mobile scale. The dashboard keeps its desktop layout and applies the STC Bank reference scale only below `1024px`. Shared tokens and component primitives must remain sector-neutral and must not be changed by Stay-specific feature work unless the task explicitly updates shared UI rules.

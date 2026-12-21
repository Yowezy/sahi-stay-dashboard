# صاحي للشقق — SAHI STAY Dashboard

Arabic-first, RTL daily operations dashboard for **صاحي للشقق**: apartment availability, bookings awaiting payment, one-tap payment confirmation, coordinators, bot reply templates, WhatsApp pairing and stay settings — built as a modular monolith with **React + TypeScript + Vite** and a data layer separated from the UI.

The app defaults to the Sahi engine API (`VITE_API_BASE_URL`) with session login. For offline demos and tests, an opt-in **local demo data store** supplies a seeded Riyadh stay labelled «بيانات تجريبية / تجريبي» and persists edits in `localStorage`. Pages talk only to repository interfaces in `src/data/`, so either data source can be swapped without touching UI code.

---

## Quick start

Requirements: Node.js 20.19+ or 22.12+ (Vite 8) and npm. Verified with Node 26.12.

```bash
cd sahi-stay-dashboard
npm install
npm run dev        # start Vite dev server (http://localhost:5173)
```

Other scripts:

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the local dev server |
| `npm run build` | Type-check (`tsc -b`) and build the production bundle into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | Strict TypeScript check (`tsc -b`) |
| `npm run test` | Run the Vitest suite once (jsdom + Testing Library) |
| `npm run test:watch` | Run tests in watch mode |

### Data modes

- **Engine API (default):** `VITE_API_BASE_URL` defaults to `https://sahi-engine.yowezy.workers.dev`; the app shows the owner login screen and stores the session token in `sessionStorage` (`sahi.stay.session.v1`). Role capabilities come from the login response.
- **Local demo (opt-in):** set `VITE_USE_LOCAL_DATA=true` (see `.env.example`) to run without a backend. Every write is persisted in `localStorage` under `sahi-stay-dashboard` (`schemaVersion: 1`).

### Demo data & resetting

- The demo stay is **«صاحي للشقق»** in الرياض, clearly labelled as demo in the sidebar and mobile top bar.
- Seed data lives in `src/data/seed.ts`. Booking and block dates are generated relative to **today in Asia/Riyadh** at first launch, so Today always has realistic arrivals, departures, staying guests and awaiting-payment bookings.
- To reset the demo, open DevTools → Application → Local Storage and delete the `sahi-stay-dashboard` key (or run `localStorage.removeItem('sahi-stay-dashboard')` in the console), then reload.
- If storage is unavailable or corrupt, the app safely falls back to an in-memory fresh seed.

### Seeded data

| Apartment | Area | Price / night | Capacity | Demo blocked nights |
| --- | --- | --- | --- | --- |
| شقة الياسمين (`apt-yasmin`) | حي الياسمين | 420 ر.س | 4 guests · 2BR · 2BA | — |
| استوديو النرجس (`apt-narjis`) | حي النرجس | 260 ر.س | 2 guests · 1BR · 1BA | today +4, +5 (check-in dates) |
| شقة الملقا الفاخرة (`apt-malqa`) | حي الملقا | 650 ر.س | 6 guests · 3BR · 3BA | — |
| شقة حطين (`apt-hittin`) | حي حطين | 520 ر.س | 4 guests · 2BR · 2BA | today +7 |
| شقة العليا (`apt-olaya`) | حي العليا | 380 ر.س | 3 guests · 2BR · 1BA | — |

| Coordinator | Role | Phone | Assigned apartments |
| --- | --- | --- | --- |
| سارة الحربي (`coord-sara`) | منسقة الحجوزات | 0551112233 | الياسمين، النرجس، العليا |
| عبدالله القحطاني (`coord-abdullah`) | مشرف الشقق | 0554445566 | الملقا، حطين، الياسمين |
| نورة العتيبي (`coord-noura`) | منسقة واتساب | 0557778899 | كل الشقق (قائمة فارغة) |

Ten seeded bookings (`booking-seed-1..10`) cover arrivals today, departures today, guests staying now, near-future stays, one cancelled booking and one past confirmed booking. Three bookings are `awaiting-payment`; seeded payment proofs point to the placeholder `/proofs/mock-transfer.svg`. References follow `SS-XXXXXX` (Latin uppercase letters/digits).

Seeded stay settings: اسم المنشأة «صاحي للشقق», الرياض, check-in `15:00`, check-out `12:00`, support phone `0551234567`, IBAN payment instructions, staff handoff `off`, read-only owner alert number `+966 55 123 4567` and read-only WhatsApp number `+1 (555) 650-6238` with status `connected`.

Seeded subscription: **الباقة التأسيسية** — 249 ر.س/شهر, first 10 stays, 12-month price lock, 3 months upfront (`747` ر.س), setup fee waived, active.

---

## Screens

| Route | Screen | Capabilities |
| --- | --- | --- |
| `#/today` | اليوم | Today's arrivals/departures, currently staying guests, awaiting-payment queue with one-tap «تأكيد دفع الحجز», manual booking CTA, jump to all bookings |
| `#/bookings` | الحجوزات | Full table with search (guest / phone / reference / apartment), status and apartment filters, clear filters, mock payment proof preview, confirm payment, cancel with confirmation dialog, manual booking modal |
| `#/apartments` | الشقق | Apartment cards with Google Maps location link and nightly price; add / edit / delete; 30-day availability calendar to block or reopen nights; delete guard while upcoming active bookings exist |
| `#/coordinators` | المنسقون | Coordinator cards with phone link and assigned apartments; add / edit / delete; apartment assignment checkboxes; delete guard while upcoming active bookings exist |
| `#/bot-messages` | رسائل البوت | Bot reply list, protected required variables, atomic `{{variable}}` chips, live WhatsApp preview using real stay/apartment/booking data, save and reset with confirmation |
| `#/connect-whatsapp` | ربط واتساب | Live connection status (connected / pending / disconnected), real inline QR and phone-number pairing with an 8-character code, numbered Arabic instructions, disconnected alert with relink, refresh and demo pairing controls |
| `#/settings` | الإعدادات | Stay name, city, description, location, mandatory Google Maps link with validated open link, support phone, check-in/out times, payment instructions, staff-handoff switch (default off); read-only WhatsApp status panel; dirty tracking, reset and save |
| `#/account` | الحساب | Login/session status, founding plan details (249 ر.س/شهر, 12-month lock, 3 months upfront = 747 ر.س, setup fee waived), renewal dates and display-only payment notice |

Navigation uses hash URLs so the built app can be hosted on Cloudflare Pages without server-side rewrites. All UI text is Arabic RTL with Latin digits (`NUMBER_LOCALE = 'ar-SA-u-nu-latn'`); code, identifiers and comments are English.

Owner-only actions (apartment/coordinator edits, settings/bot edits, booking confirm/cancel and WhatsApp controls) render as read-only with `ReadOnlyNotice` for reception sessions or data sources without write capability.

---

## Project structure

```text
sahi-stay-dashboard/
├── index.html                       # RTL Arabic document shell, metadata + SAHI STAY favicon
├── public/
│   ├── sahi-logo.svg                # Sidebar / auth wordmark
│   ├── sahi-favicon.svg             # Favicon
│   └── proofs/mock-transfer.svg     # Demo payment-proof placeholder
├── package.json / tsconfig*.json / vite.config.ts
├── src/
│   ├── main.tsx                     # React bootstrap + CSS imports
│   ├── App.tsx                      # Direction.Provider, auth gate, lazy routes, repository injection
│   ├── app/                         # Shell, hash router, data/query + toast/auth plumbing
│   │   ├── AppShell.tsx             # Sidebar / mobile drawer, topbar, plan card
│   │   ├── AuthProvider.tsx         # API login/logout, session storage, role capabilities
│   │   ├── DataProvider.tsx         # Holds Repositories + invalidation version
│   │   ├── useRepoQuery.ts          # Promise query hook reloading on invalidation
│   │   ├── ToastProvider.tsx        # Arabic success/error toasts
│   │   ├── useHashRoute.ts
│   │   └── routes.ts
│   ├── components/                  # Shared accessible primitives (Dialog, ConfirmDialog,
│   │   │                            # FormField, EmptyState, StatusBadge, TagInput, ReadOnlyNotice…)
│   │   └── ui/                      # shadcn-style controls (Button, Card, Badge, Input, …)
│   ├── modules/
│   │   ├── bookings/                # TodayPage, BookingsPage, BookingFormModal, rules + tests
│   │   ├── apartments/              # ApartmentsPage, ApartmentFormModal, ApartmentCalendar, validation + tests
│   │   ├── coordinators/            # CoordinatorsPage, CoordinatorFormModal, validation + tests
│   │   ├── bot-messages/            # BotMessagesPage, BotMessagesSection + UI tests
│   │   ├── whatsapp/                # ConnectWhatsAppPage, PairingQr + UI tests
│   │   ├── settings/                # SettingsPage, validation + UI tests
│   │   ├── account/                 # AccountPage + UI tests
│   │   └── auth/                    # LoginPage, PlatformAdminNotice + UI tests
│   ├── data/                        # UI-independent data layer
│   │   ├── types.ts                 # Domain types + RepositoryCapabilities
│   │   ├── time.ts                  # Asia/Riyadh date/time helpers
│   │   ├── bookingStatus.ts         # Blocking vs non-blocking booking statuses
│   │   ├── botMessages.ts           # Default bot reply definitions
│   │   ├── seed.ts                  # Demo seed data builder
│   │   ├── errors.ts                # Typed domain errors
│   │   ├── repositories/            # Repository interfaces per area + Repositories bundle
│   │   ├── local/                   # LocalDatabase + localStorage repositories
│   │   └── api/                     # ApiClient, session, DTO mappers, API repositories, error messages
│   ├── shared/                      # Formatters, labels, bot-message helpers, validation
│   ├── assets/fonts/                # Bundled Thmanyah Serif Display woff2 files
│   ├── test/                        # setup, MemoryStorage, renderApp helper, API mock
│   └── index.css                    # Design tokens, RTL/mobile scale and component styles
└── DESIGN.md                        # Design system, RTL, typography, mobile scale, code splitting
```

Dependency rule: `modules/*` and `app/*` import data only through repository interfaces and `data/api/errors`; the lib-level `shared/*` helpers stay free of repository imports. Local repositories are wired only in `createLocalRepositories` / the explicit demo flag.

---

## Data model

All stay-scoped entities carry `stayId`; the local store represents the single demo stay. Dates use `YYYY-MM-DD`, times use `HH:mm` 24-hour strings, and "today" is always resolved in **Asia/Riyadh** (`src/data/time.ts`).

| Entity | Key fields |
| --- | --- |
| `Apartment` | `id`, `stayId`, `name`, `city`, `district`, `locationUrl` (Google Maps), `pricePerNightSar`, `maxGuests`, `bedrooms`, `bathrooms`, `notes`, `blockedDates: string[]` (check-in night dates), `createdAt` |
| `Booking` | `id`, `stayId`, `reference` (`SS-XXXXXX`), `guestName`, `guestPhone`, `apartmentId` + `apartmentName` snapshot, `checkIn`, `checkOut` (exclusive), `nights`, `totalSar`, `status`, `paymentProofUrl: string \| null`, `source: 'whatsapp' \| 'manual'`, `coordinatorId` + `coordinatorName` snapshot, `notes`, `createdAt`, `updatedAt` |
| `BookingStatus` | `awaiting-payment` (بانتظار الدفع), `confirmed` (مؤكد), `cancelled` (ملغي) |
| `Coordinator` | `id`, `stayId`, `name`, `phone`, `role`, `apartmentIds: string[]` (empty = all apartments), `notes`, `createdAt` |
| `StaySettings` | `stayId`, `stayName`, `city`, `description`, `location`, `mapsUrl`, `supportPhone`, `checkInTime`, `checkOutTime`, `paymentInstructions`, `staffHandoffEnabled` (default `false`); **read-only engine-owned:** `ownerAlertNumber`, `whatsappStatus`, `whatsappNumber` |
| `WhatsAppConnection` | `status: 'connected' \| 'pending' \| 'disconnected'`, `phoneNumber`, `connectedAt`, `pairingCode` (8 Latin characters), `qrPayload` |
| `BotMessage` | `key`, `label`, `defaultTemplate`, `template`, `isModified`, `variables`, `requiredVariables`, `updatedBy`, `updatedAt` |
| `Subscription` | `stayId`, `planName`, `monthlyPriceSar` (249), `lockedMonths` (12), `upfrontMonths` (3), `upfrontTotalSar` (747), `setupFeeWaived` (true), `status`, `trialEndsAt`, `priceLockedUntil`, `startedAt`, `currentPeriodEndsAt`, `nextRenewalAt` |

`BotMessageKey`: `greeting`, `ask_dates`, `booking_received`, `booking_confirmed`, `payment_reminder`, `payment_received`, `check_in_instructions`, `cancelled`, `no_availability`, `staff_handoff`, `thanks_goodbye`.

### Repository interfaces

| Repository | Methods |
| --- | --- |
| `apartments` | `list()`, `create(input)`, `update(id, input)`, `delete(id)` |
| `bookings` | `list()`, `get(id)`, `create(input)`, `confirm(id)`, `cancel(id)` |
| `coordinators` | `list()`, `create(input)`, `update(id, input)`, `delete(id)` |
| `settings` | `get()`, `update(StaySettingsUpdate)` |
| `whatsapp` | `get()`, `requestQr()`, `requestPairingCode(phoneNumber)`, `setStatus(status)` |
| `botMessages` | `list()`, `update(key, template)`, `reset(key)` |
| `subscription` | `get()` |

All methods return Promises. Every `Repositories` bundle also exposes `source` and `capabilities`: `{ editApartments, editCoordinators, editSettings, updateBookingStatus, manageWhatsApp }`. Local repositories set all five to `true`; API repositories set write capabilities for `owner` only and keep `manageWhatsApp: false` (QR/phone linking is available, status simulation is a local-demo tool).

### Domain errors and rules

- `BookingConflictError` — new stay overlaps an active booking (`confirmed` or `awaiting-payment`) for the same apartment; carries `conflict`.
- `RecordInUseError` — apartment or coordinator still referenced by upcoming active bookings (`checkOut >= today`); carries `recordType` and `upcomingCount`.
- `RecordNotFoundError` — unknown id.
- `InvalidReferenceError` — invalid/ref-order dates, unknown apartment or unknown coordinator.
- `FeatureUnavailableError` — API WhatsApp status simulation is not exposed.
- `ApiError(status, code)` — API/engine failures normalized to short Arabic messages (`toArabicErrorMessage`).

Local business rules enforced by repositories:

- **Validation before save:** invalid date strings or `checkOut <= checkIn` raise `InvalidReferenceError`; apartment/coordinator references are checked;
- **Blocked nights:** any stay night in `apartment.blockedDates` raises `ApiError(409, 'apartment_blocked')`;
- **Booking conflict:** overlapping active booking for the same apartment raises `BookingConflictError`; cancelled bookings do not block; checkout/check-in on the same day is allowed (nights are `[checkIn, checkOut)`);
- **Renaming snapshots:** a new booking copies apartment name/price into `apartmentName`, `nights` and `totalSar`; coordinator name is snapshotted;
- **Delete guards:** apartments and coordinators with upcoming active bookings cannot be deleted. Deleting an apartment also removes its id from every coordinator's `apartmentIds`;
- **Read-only engine fields:** settings updates never change `ownerAlertNumber`, `whatsappStatus` or `whatsappNumber`;
- **Atomic persistence:** every mutation works on a cloned snapshot before saving, so failed writes leave state intact.

### Validation

Arabic validation messages live next to each module (`apartmentValidation.ts`, `coordinatorValidation.ts`, `settingsValidation.ts`, `bookingRules.ts`) with field-level errors and an ordered, de-duplicated error summary.

- Phone numbers accept 8–15 digits with common formatting.
- Google Maps links accept `google.com/maps…`, `maps.google.com`, `maps.app.goo.gl`, `goo.gl/maps` over `https://`/`http://`.
- Check-in/check-out settings must be valid 24-hour `HH:mm`.
- Free-text notes/descriptions/payment instructions reject embedded links.
- Bot templates reject empty content, length > 500, unknown variables, missing required variables and raw links; templates are edited atomically with variable chips.

---

## Engine API integration

`src/data/api/` implements the same repository interfaces over `fetch`:

- `ApiClient` adds `Authorization: Bearer <token>` from session state, parses JSON, maps HTTP status/error codes to `ApiError`, and calls `onUnauthorized` on 401.
- `AuthProvider` handles `POST /api/login` (returns `{ token, role, stayId }`), stores the session only in `sessionStorage` under `sahi.stay.session.v1`, creates role-scoped repositories, and revokes via `POST /api/logout` (clearing locally even when the network call fails).
- `platform_admin` sessions are shown a dedicated notice instead of the stay dashboard.
- Owner writes are guarded client-side (`assertOwnerWrite`) without a network call; reception sessions get read-only UI and calm `403 forbidden` errors if called directly.
- All DTO mapping lives in `src/data/api/mappers.ts`; field names match `Api*` types in `src/data/api/types.ts`.

### API endpoints used

| Method & path | Maps to |
| --- | --- |
| `POST /api/login`, `POST /api/logout` | Session login/logout |
| `GET /api/apartments`, `POST /api/apartments`, `PUT /api/apartments/:id`, `DELETE /api/apartments/:id` | `apartments.*` (owner writes) |
| `GET /api/bookings`, `POST /api/bookings`, `POST /api/bookings/:id/confirm`, `POST /api/bookings/:id/cancel` | `bookings.*` (confirm/cancel owner-only) |
| `GET /api/coordinators`, `POST /api/coordinators`, `PUT /api/coordinators/:id`, `DELETE /api/coordinators/:id` | `coordinators.*` (owner writes) |
| `GET /api/stay`, `PUT /api/stay` | `settings.get()` / `settings.update()` (owner-only; read-only fields never sent) |
| `GET /api/whatsapp-link/status`, `POST /api/whatsapp-link/qr`, `POST /api/whatsapp-link/pairing-code` | `whatsapp.get()`, `whatsapp.requestQr()`, `whatsapp.requestPairingCode(phoneNumber)` (404/405/501 fall back to an isolated in-memory mock inside `ApiWhatsAppRepository.ts`) |
| `GET /api/bot-messages`, `PUT /api/bot-messages/:key`, `DELETE /api/bot-messages/:key` | `botMessages.*` (owner-only) |
| `GET /api/subscription` | `subscription.get()` |

Server error codes mapped to Arabic messages include `network`, `invalid_credentials`, `too_many_attempts`, `unauthorized`, `no_stay`, `forbidden`, `maps_url_required`, `invalid_maps_url`, `invalid_time`, `empty_template`, `template_too_long`, `unknown_variable`, `required_variable_missing`, `links_not_allowed`, `invalid_name`, `invalid_phone`, `invalid_body`, `apartment_blocked`, `in_use`, `not_found` and `conflict`/`booking_conflict`.

---

## Design system

See `DESIGN.md` for the full rules. Highlights:

- **Tokens** (`src/index.css`): ink `#0B0B0C`, paper `#F9F9F9`, white cards with soft shadow and 16px radius, neutral grays, single lime accent `#C6F135`, refined error tones, success/warn soft tones; black hero panels (subscription, WhatsApp status, sidebar plan card) with lime numerals.
- **Typography**: bundled **Thmanyah Serif Display** (400/500/700) for headings and display numbers inside dashboard content, dialogs, mobile topbar and auth screens; **Space Grotesk Variable** + **IBM Plex Sans Arabic** for body, controls, bot editor/preview and sidebar. Latin digits everywhere via `formatNumber` / `NUMBER_LOCALE`.
- **RTL**: `Direction.Provider dir="rtl"` at the root plus `<html lang="ar" dir="rtl">`; dialogs/radio groups set `dir="rtl"`.
- **Mobile scale (`< 1024px`)**: STC Bank reference scale (page title 24, section 20, card 17, stat 30, subscription price 32, primary CTA 52, secondary 48, inputs/selects 52, chips 44, badges 28, icons 16–18, card/dialog radius 16, control radius 12) scoped to `#main-content`, `.mobile-topbar`, `.auth-screen` and dialog content, with sidebar drawer rules and the readable stay name. Desktop values are unchanged except the shared `#F9F9F9` page background.
- **Accessibility**: semantic landmarks, labelled inputs with `aria-invalid`/`aria-describedby`, `role="alert"` error summaries, focus-visible rings, skip link, keyboard-dismissible dialogs and drawer, 44px minimum touch targets, `prefers-reduced-motion` support.
- **Code splitting**: every route screen is `React.lazy` inside a `Suspense` boundary with a shared loading state; Vite/Rolldown extracts `react-vendor` and a small `vendor` group.

---

## Tests

```bash
npm run test        # 19 files, 78 tests
npm run typecheck
npm run build
```

Coverage highlights:

- `src/data/time.test.ts` — Asia/Riyadh date/time helpers, day/month arithmetic, stay nights, overlap detection.
- `src/shared/format.test.ts`, `src/shared/validation.test.ts`, `src/shared/botMessages.test.ts` — Arabic formatting (Latin digits), phone/Maps/time/date validation, bot variable extraction/missing-required detection.
- `src/data/local/localRepositories.test.ts` — seed accuracy, persistence across instances, corrupt-storage fallback, booking validation/conflict/blocked-nights errors, snapshot fields, apartment/coordinator delete guards, settings read-only fields, WhatsApp pairing/status transitions, bot template validation/reset.
- `src/data/api/apiRepositories.test.ts` — API mappers, request shapes, owner/reception capability gating, session storage, no-network forbidden writes, WhatsApp feature-unavailable behavior, error normalization.
- `src/modules/bookings/bookingRules.test.ts`, `src/modules/apartments/apartmentValidation.test.ts`, `src/modules/coordinators/coordinatorValidation.test.ts`, `src/modules/settings/settingsValidation.test.ts` — field rules and Arabic messages.
- `src/modules/bookings/bookings.ui.test.tsx` — Today arrivals/departures/staying/awaiting counts and one-tap payment confirm; manual booking live quote and creation; blocked-night rejection; Bookings search/filter/proof preview/confirm/cancel dialog.
- `src/modules/apartments/apartments.ui.test.tsx` — list, create with 30-day calendar blocking, edit price, delete guard and clean delete.
- `src/modules/coordinators/coordinators.ui.test.tsx` — list, create with assignment, validation, delete guard and clean delete.
- `src/modules/settings/settings.ui.test.tsx` — read-only WhatsApp panel, validation, save and dirty-state reset.
- `src/modules/bot-messages/bot-messages.ui.test.tsx` — live preview with stay data, required-variable guards, save and reset.
- `src/modules/whatsapp/connect-whatsapp.ui.test.tsx` — connected/disconnected/pending states, real inline QR, 8-character phone pairing code, numbered instructions and simulation controls.
- `src/modules/account/account.ui.test.tsx` — founding plan details and display-only notice.
- `src/modules/auth/auth.ui.test.tsx` — SAHI STAY login branding, validation/sign-in/logout API flow, invalid credentials, platform-admin exclusion.
- `src/app/permissions.ui.test.tsx` — read-only reception capabilities across bookings, Today, apartments, coordinators, bot messages, settings and WhatsApp.

---

## Explicitly NOT built (and why)

- **Payment gateway or automatic payment detection** — no checkout, cards, wallets, unique-amount trick or bank integration. The owner reviews the guest's transfer proof manually and taps «تأكيد دفع الحجز». Subscription/billing stays display-only.
- **Real WhatsApp engine runtime** — no WhatsApp Web session, Meta webhooks, message sending or bot runtime is implemented in this frontend. The connect screen calls the `/api/whatsapp-link/*` contract (with an isolated in-memory mock fallback when the engine endpoints are not ready), renders a real inline SVG QR from `qrPayload`, and never uses screenshots.
- **Deployment** — this repository is source only; nothing is deployed to Cloudflare Pages/Workers yet.
- **Multi-stay onboarding / registration / tenancy management** — single seeded stay in local mode; `stayId` fields prepare for the engine.
- **Subscription management actions** — no upgrade/downgrade/cancel, invoices or payment history.
- **Reports/analytics, exports, audit log, real-time collaboration, pagination** — out of scope for this dashboard slice.
- **English UI / locale switch** — Arabic RTL only; Latin digits are used within Arabic text.

---

## Production context (for reference, not implemented here)

The production engine (`sahi-engine.yowezy.workers.dev`) owns the stay data, auth roles, booking rules, bot templates, subscription state and WhatsApp connection. The dashboard is a client of that engine and never stores secrets; the session token lives in `sessionStorage` only. All seeded names, bookings and payment-proof placeholders are hypothetical demo data.

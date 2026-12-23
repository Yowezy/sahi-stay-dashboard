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
    auth/                 Login, platform-admin notice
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

Routes are hash paths defined in `src/app/routes.ts`: `#/today`, `#/bookings`, `#/apartments`, `#/coordinators`, `#/bot-messages`, `#/connect-whatsapp`, `#/settings`, and `#/account`. Every route screen is loaded lazily with `React.lazy` inside a shared `Suspense` loading boundary. `src/App.tsx` sets `dir="rtl"` and updates the document title from the active route label.

### State and data flow

- `DataProvider` supplies the active `Repositories` bundle and an invalidation counter.
- `useRepoQuery` loads data from repositories and reloads when invalidated.
- Mutations update a repository, then call `invalidate()` so affected pages refresh.
- Toasts surface Arabic success and error feedback. Domain errors are normalized to short Arabic messages in `src/data/api/errors.ts`.
- Local repositories operate on a cloned snapshot and only commit the snapshot after a successful mutation, so failed writes leave prior data intact.

## Authentication and roles

- `POST /api/login` returns a bearer token, role, and Stay id. The session is stored in `sessionStorage` under a versioned key; it is never stored in `localStorage`.
- `ApiClient` adds the bearer token to requests, parses JSON, maps HTTP errors to typed `ApiError` codes, and triggers logout handling on authenticated `401` responses.
- `AuthProvider` exposes auth state and builds role-scoped repositories from the role returned by the engine.
- `owner` can perform Stay writes (apartments, coordinators, settings, booking status, bot messages).
- `reception` is read-only in the UI and write actions are blocked client-side without making a network request; direct server enforcement remains the engine's responsibility.
- `platform_admin` sessions receive a dedicated notice and cannot enter the Stay dashboard.
- Write capability flags are exposed through `capabilities` so pages can render read-only states consistently.

## Engine API contract

The dashboard contract lives in `src/data/api/types.ts` and is mapped to domain models in `src/data/api/mappers.ts`.

### Endpoints used by the dashboard

| Area | Method and path | Notes |
| --- | --- | --- |
| Auth | `POST /api/login`, `POST /api/logout` | Login returns token, role, and Stay id; logout revokes session. |
| Stay settings | `GET /api/stay`, `PUT /api/stay` | Read-only fields are never sent in update bodies. |
| Apartments | `GET /api/apartments`, `POST /api/apartments`, `PUT /api/apartments/:id`, `DELETE /api/apartments/:id` | Owner writes only; list/create/update use the apartment contract below. |
| Bookings | `GET /api/bookings`, `POST /api/bookings`, `POST /api/bookings/:id/confirm`, `POST /api/bookings/:id/cancel` | Owner status actions; manual booking creation. |
| Coordinators | `GET /api/coordinators`, `POST /api/coordinators`, `PUT /api/coordinators/:id`, `DELETE /api/coordinators/:id` | Owner writes only. |
| Bot messages | `GET /api/bot-messages`, `PUT /api/bot-messages/:key`, `DELETE /api/bot-messages/:key` | Per-Stay template overrides; owner writes only. |
| Subscription | `GET /api/subscription` | Stay subscription summary. |
| WhatsApp linking | `GET /api/whatsapp-link/status`, `POST /api/whatsapp-link/qr`, `POST /api/whatsapp-link/pairing-code` | Connection status and linking actions. |

### Apartment DTO

The apartment contract includes the existing Stay fields plus optional entry-detail fields:

- Identity and location: `id`, `stayId`, `name`, `city`, `district`, `locationUrl`, `createdAt`.
- Stay details: `pricePerNightSar`, `maxGuests`, `bedrooms`, `bathrooms`, `notes`, `blockedDates`.
- Entry details: `unitNumber`, `buildingOrFloor`, `entryMethod`, `accessCode`, `parkingInstructions`, `wifiNetworkName`, `wifiPassword`, `additionalEntryInstructions`.

Write bodies always send all entry-detail fields as trimmed strings; an empty string clears a field. Incoming DTOs treat missing entry-detail fields from older engines as empty strings so existing deployments remain compatible. Server validation limits are: unit number 30 characters, building/floor 120, entry method 500, access code 100, parking instructions 500, Wi-Fi network name 100, Wi-Fi password 100, additional instructions 1000. Values are trimmed only at the edges; internal Arabic and Latin text is preserved. Invalid values return field-specific error codes that do not echo the submitted value.

### Error mapping

`ApiError` carries HTTP status and engine error code. `toArabicErrorMessage` converts error codes to concise Arabic messages, including apartment entry-detail validation codes, network failure, unauthorized/forbidden states, booking conflicts, blocked dates, template validation errors, and unavailable WhatsApp-link endpoints. Errors never include access codes, Wi-Fi passwords, tokens, or other submitted values.

## Apartment entry-detail privacy

Entry-detail fields exist so an owner can maintain the information a confirmed guest will eventually receive. In the current scope they are stored and edited only:

- The apartment form modal prefills entry-detail fields for editing and shows a short Arabic note that details are sent only after booking confirmation.
- Access code and Wi-Fi password inputs are owner-editable in that modal with browser autocomplete disabled and LTR display for code-like values. They are never rendered on apartment cards, booking views, bot-message previews, or unrelated screens.
- The dashboard sends values only to the Stay-scoped authenticated engine API through the owner-only apartment update/create path.
- Tests use obviously fake `TEST-ONLY` placeholders. Never put real codes or passwords into tests, fixtures, documentation, logs, or reports.
- The dashboard does not send entry details to guests. Guest delivery and scheduling belong to a separate future engine run.

## WhatsApp linking states

`ConnectWhatsAppPage` derives a single visible state from the engine connection DTO and local interaction state:

- `connected`: shows a connected badge, status explanation, phone/connected time when available, and post-connection test instructions. QR, pairing code, and relinking controls are hidden.
- `connecting`: shows an explicit connecting state and cancels polling display after a 120-second timeout; retry returns to the QR/relink display rather than pretending to be connected. If status fails during connecting, an explanatory error with retry is shown.
- `pending`: shows the QR region when a QR payload exists, or the phone-pairing panel when a pairing code exists. Pairing codes are credential-like, normalized to 8 alphanumeric characters, displayed grouped as `XXXX-XXXX`, copyable, and replaceable with a new code.
- `disconnected` or unavailable: shows honest disconnected/unavailable messaging and relinking controls. Unsupported engine responses (404/405/501) become a typed unavailable error instead of fake data; network/status failures show an explicit error with retry.
- Polling runs every 4 seconds while not connected, refreshes on focus/visibility, and stops once connected. No state is invented locally.

## Local demo mode

When the local-data flag is explicitly enabled, `createLocalRepositories` seeds the demo Stay into `localStorage` under a versioned snapshot key. The snapshot includes Stay settings, apartments (including empty or edited entry details), coordinators, bookings, subscription, bot-message overrides, and WhatsApp connection state. Snapshot normalization fills fields missing from older saved snapshots with safe empty/default values so existing demo data does not break. Local mode is for demos and tests only; production must use the engine API.

## Shared design system

`DESIGN.md` is the source of truth for approved desktop styling, RTL behavior, typography, color tokens, and the shared mobile scale. The dashboard keeps its desktop layout and applies the STC Bank reference scale only below `1024px`. Shared tokens and component primitives must remain sector-neutral and must not be changed by Stay-specific feature work unless the task explicitly updates shared UI rules.

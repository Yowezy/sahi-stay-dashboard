# SAHI STAY Dashboard

Arabic-first, RTL daily operations dashboard for the SAHI STAY apartment-booking business. It lets a Stay owner or reception account review today's arrivals and departures, manage bookings and payment confirmations, maintain apartments and coordinators, edit bot reply templates, connect WhatsApp, and view Stay settings, subscription details, and account status.

The application is a React, TypeScript, Vite, and shadcn/ui front end. It talks to the SAHI STAY engine through an authenticated JSON API, or to an explicitly enabled local demo repository for offline demos and tests. Arabic is the dashboard user language and layout direction; code, comments, tests, CI, and documentation are in English.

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
| `#/today` | Today | `src/modules/bookings/` | Today's arrivals, departures, currently staying guests, awaiting-payment queue, manual booking, and payment confirmation. |
| `#/bookings` | Bookings | `src/modules/bookings/` | Full booking table with search, status and apartment filters, payment-proof previews, confirm/cancel actions, and manual booking. |
| `#/apartments` | Apartments | `src/modules/apartments/` | Apartment details, location link, nightly price, entry-detail fields, availability calendar, and guarded delete. |
| `#/coordinators` | Coordinators | `src/modules/coordinators/` | Coordinator details, assigned apartments, add/edit/delete, and booking guard. |
| `#/bot-messages` | Bot messages | `src/modules/bot-messages/` | Bot reply templates, atomic variable chips, live preview, save, and reset. |
| `#/connect-whatsapp` | Connect WhatsApp | `src/modules/whatsapp/` | Live connection status, QR and phone pairing, post-connection guidance, and retry/timeout states. |
| `#/settings` | Settings | `src/modules/settings/` | Stay information, location and Google Maps link, support phone, check-in/out times, payment instructions, staff-handoff switch, and read-only WhatsApp details. |
| `#/account` | Account | `src/modules/account/` | Session state, display-only founding plan, and payment notice. |

Shared UI primitives live under `src/components/`, app shell and providers under `src/app/`, repositories and API mapping under `src/data/`, and shared formatters, validation, labels, and bot-message helpers under `src/shared/`.

## Data, authentication, and privacy

- All Stay-domain reads and writes go through the `Repositories` bundle in `src/data/repositories/`. UI modules do not call `fetch` directly.
- Production sessions use a bearer token in memory/session storage and role capabilities from the engine login response. Owner accounts can edit Stay data; reception accounts are read-only; platform-admin accounts see a dedicated notice instead of the Stay dashboard.
- Apartment entry-detail fields are optional, trimmed at save boundaries, and preserved exactly inside the value. Empty means not provided.
- Access codes and Wi-Fi passwords are maintained only in the owner apartment edit form and are never rendered on apartment cards or unrelated screens. They must not be logged, echoed in errors, or included in snapshots, fixtures, or reports. Tests use obviously fake placeholders.
- Entry details are stored and edited only; sending entry details to guests belongs to a separate future scheduling run and is not part of this dashboard.
- WhatsApp linking states and errors come from the engine. The dashboard never invents a QR payload, pairing code, or connected state when endpoints are unavailable.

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

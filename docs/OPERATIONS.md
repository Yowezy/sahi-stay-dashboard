# Operations

## Runtime and package management

- Verified Node.js version: `26.12.0` (matches the repository dependency cache and GitHub Actions setup).
- Vite 8 requires Node.js 20.19+ or 22.12+; use the pinned CI version for reproducible verification.
- Install with `npm ci` so `package-lock.json` is respected without changing dependency versions.

## Local development

```bash
npm ci
npm run dev
```

Open the printed local URL. The dashboard uses the engine API by default and requires a login. For offline demos, set `VITE_USE_LOCAL_DATA=true` in a local environment file; the demo uses seeded data and browser `localStorage` only.

### Configuration binding names only

The dashboard recognizes only these Vite environment binding names:

- `VITE_API_BASE_URL` — engine API base URL override.
- `VITE_USE_LOCAL_DATA` — explicit local demo opt-in.

No secrets, tokens, phone numbers, or production credentials are stored in this repository. Engine-side bindings and secrets are managed in the engine repository and hosting environment, not here. `.env.example` documents names only; never commit a populated `.env`.

Browser storage names are also treated as internal versioned keys: the auth session uses `sessionStorage`, and the optional local demo snapshot uses `localStorage`. Do not copy session or demo data into tickets, logs, screenshots, tests, or reports.

## Verification commands

Run in this order for CI parity:

```bash
npm ci
npm run typecheck
npm test
npm run build
node scripts/secret-scan.mjs
node scripts/changed-scope-report.mjs
```

Local preview:

```bash
npm run preview
```

`npm run build` performs `tsc -b && vite build` and writes the production static bundle to `dist/`.

## GitHub Actions CI

Workflow: `.github/workflows/ci.yml`.

Triggers:

- pushes to `main`;
- pull requests targeting `main`.

Controls:

- permissions: `contents: read` only;
- no secrets, production credentials, or write permissions;
- job timeout bounded to prevent hung runs;
- concurrency group per workflow/ref with `cancel-in-progress: true` so superseded runs are cancelled;
- Node setup uses the repository's verified Node `26.12.0` and npm dependency caching keyed from the lockfile.

Steps in order:

1. Checkout with persisted credentials disabled.
2. Set up Node with npm cache.
3. `npm ci` for lockfile-faithful installation.
4. `npm run typecheck`.
5. `npm test` (full suite).
6. `npm run build` (production build).
7. `node scripts/secret-scan.mjs` (secret scan; reports rule names and paths only, never values).
8. `node scripts/changed-scope-report.mjs` (changed-file scope report for the push or pull request base).

Any failed step fails the workflow. The workflow deliberately contains no deployment, no secret references, and no write permissions.

### Secret scan rules

`scripts/secret-scan.mjs` scans tracked text files and prints only rule names and paths. Current rule names:

- `private_key_block`
- `aws_access_key_id`
- `github_token`
- `slack_token`
- `google_api_key`
- `stripe_live_secret`
- `openai_api_key`
- `meta_access_token`
- `cloudflare_token_assignment`
- `bound_secret_assignment`

Matched content is never printed, and findings fail the scan with a nonzero exit code.

### Changed-file scope report

`scripts/changed-scope-report.mjs` prints changed files with status and scope category (`ci`, `docs`, `tests`, `api-data`, `ui`, `styles`, `config`, `other`) plus review-focus tags for privacy-sensitive areas. It accepts `BASE_SHA`/`GITHUB_EVENT_BEFORE` and `HEAD_SHA`/`GITHUB_SHA` from CI, falling back to the previous commit locally. It reports paths only and does not expose file contents.

## Deployment boundary

This repository has no automated deploy step. GitHub Actions must never deploy.

For an approved release outside CI:

1. Verify the intended commit and confirm CI passed.
2. Run `npm ci`, `npm run typecheck`, `npm test`, and `npm run build` from that commit.
3. Deploy the generated `dist/` artifact through the approved static hosting process.
4. Verify login and key screens against the live engine.

Never publish `.env` files, tokens, session data, entry codes, Wi-Fi passwords, or other secrets as part of a release.

## Known-good baseline and rollback

- Application version: `0.3.0` (`package.json`).
- Previous known-good baseline: commit `6609370053344dba5a8eaeec31254dc97346a644` on `main` (apartment entry-detail storage/editing and the shared mobile icon scale).
- Rollback head before the dashboard/engine contract-alignment run: commit `b7ced4bcd3f739f0142af4d14204b77f587690f5` on `main` (the documentation/CI/test-resilience baseline with the same production behavior as the previous baseline).
- Rollback head before the apartment/establishment location cleanup run: commit `40c3e273da57a9a8ea1b53dd81c5e587b1cf78c5` on `main`.
- Rollback head before the mobile booking/status/delivery/pricing cleanup run: commit `befc559417190204fd7d40c1d9696aa891bbd7ba` on `main`.
- A new commit becomes the known-good stamp only after CI is green and live smoke checks pass. Record the approved release commit and deploy identifier whenever a new stamp is promoted. Do not rewrite or force-push published history.
- Stay subscription pricing remains undecided unless the engine returns decided amounts; documentation and UI must not state hardcoded prices or plan terms as decided.

Rollback procedure:

1. Identify the previous known-good commit/artifact recorded for production.
2. Check out that commit in a clean worktree (or retrieve the matching previously built artifact).
3. Run `npm ci`, `npm test`, and `npm run build` from that commit.
4. Deploy the rebuilt static artifact through the approved hosting process.
5. Verify the login screen, dashboard shell, and read-only/owner capabilities against the live engine.

Rollback restores the dashboard front end only; it does not roll back engine data or database migrations. Coordinate any engine-side rollback with the engine release owner.

## Shared dashboard UI and mobile rules

- Desktop design above the `1024px` breakpoint is approved and must remain unchanged unless a task explicitly permits a change.
- Mobile rules apply only at `max-width: 1023px` and follow the STC Bank reference scale in `DESIGN.md`.
- Current shared icon values: `24px` for navigation/icon actions and icon buttons, `20px` for inline/content icons and button icons, `16px` for small indicators; the pairing QR graphic is excluded from generic SVG sizing.
- Keep RTL, Arabic user-facing copy, Thmanyah Serif Display headings, Latin digits, and accessibility behavior intact.
- No screenshots are created or attached during operations or verification; use existing CSS tokens, accessible queries, tests, and documented measurements.

## Specialized runs

Treat changes to booking flow, entry-detail storage/privacy, WhatsApp linking states, authentication/roles, shared UI values, or engine contracts as specialized runs. Follow [AGENTS.md](../AGENTS.md) and [docs/TESTING.md](TESTING.md): isolate scope, preserve existing tests, never weaken or skip tests, use fake secrets only, and do not deploy unless explicitly instructed.

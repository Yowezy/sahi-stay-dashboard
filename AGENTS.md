# Agent and Contributor Guide

This file tells future developers and coding agents how to work in the SAHI STAY dashboard repository without breaking approved behavior, privacy, or design.

## Read first

1. [README.md](README.md) — project purpose, routes, commands, and deployment boundary.
2. [DESIGN.md](DESIGN.md) — approved desktop design, shared mobile scale, RTL, typography, colors, and accessibility rules.
3. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — modules, repository seam, engine API contract, authentication, privacy, and WhatsApp linking states.
4. [docs/OPERATIONS.md](docs/OPERATIONS.md) — setup, binding names, CI, known-good baseline, rollback, and deployment rules.
5. [docs/TESTING.md](docs/TESTING.md) — test coverage, quality rules, and verification commands.

## Baseline discipline

- Pull and confirm the expected starting head before editing. If the remote head differs, stop and report it.
- Check `git status` before and after work. Ignore untracked `.wrangler/` files and never commit them.
- Keep each run scoped to its stated goal. Do not mix unrelated refactors, dependency upgrades, design changes, or copy changes into a focused run.
- Do not change production behavior, visual design, Arabic user-facing copy, engine contracts, clinic/admin dashboards, WhatsApp Link internals, or hosting configuration unless the run explicitly requires it.
- Preserve existing comments and documentation unless updating them is part of the task.
- All repository documentation, comments, commit messages, and reports must be in English. Arabic dashboard copy stays Arabic.

## Specialized-run and no-screenshot rules

Some areas are specialized and must be handled as isolated runs with explicit verification:

- booking flow, availability, payment status, and confirmation/cancellation behavior;
- apartment entry-detail fields, access codes, Wi-Fi passwords, and tenant/privacy boundaries;
- WhatsApp linking states, pairing code/QR behavior, polling, timeout, and error recovery;
- authentication, role capabilities, and session storage;
- shared dashboard UI rules, approved desktop design, and mobile sizing;
- engine API contracts and data mappers.

For specialized runs:

- Do not combine unrelated changes in the same run.
- Add or update behavior tests for every changed contract while preserving existing coverage.
- Do not delete, skip, hide, or weaken tests. Update a test only when it asserts an outdated contract, and list it in the report.
- Prefer accessible roles, labels, and user behavior over brittle full-sentence copy or DOM-order assertions. Keep enough assertions to prove the actual behavior.
- Use obviously fake test values for codes, passwords, tokens, and credentials. Never add real-looking secrets to tests, fixtures, snapshots, documentation, or commits.
- Never take or attach screenshots. Verify layout through existing CSS rules, structure, accessible queries, and documented measurements rather than image artifacts.
- Never deploy from an automated run unless explicitly instructed. A successful push is not permission to deploy.

## Privacy and secrets

- Access codes and Wi-Fi passwords must never be logged, returned in error text, shown on apartment cards or unrelated screens, included in admin/status output, or sent to guests in the current scope.
- Treat session tokens, engine credentials, and browser-stored session data as sensitive. Documentation lists configuration binding names only, never values.
- Secret scans report rule names and paths only; never print matched values.
- Before committing, run the verification commands and check the diff for accidental secrets, generated files, or unrelated changes.

## Design and mobile rules

- Preserve the approved desktop layout except where a task explicitly adds required fields or controls.
- The mobile scale applies below the desktop breakpoint (`max-width: 1023px`) only and follows the shared STC Bank reference values recorded in [DESIGN.md](DESIGN.md): body 16, secondary 14, caption floor 12, page title 24, section title 20, card title 17, primary CTA 52, secondary buttons 48, inputs/selects 52, chips 44, badges 28, radius tokens 12 for controls and 16 for cards/dialogs, and icons 24/20/16.
- Keep RTL behavior, Arabic copy, Thmanyah Serif Display headings, Latin digits for numbers/times, and existing accessibility labels.
- Do not redesign pages to accommodate new fields; use the existing form grid, components, and mobile scale classes.

## Verification before commit

Run at minimum:

```bash
npm ci
npm run typecheck
npm test
npm run build
node scripts/secret-scan.mjs
```

The secret scan reports rule names and paths only. The changed-file scope report is available locally with `node scripts/changed-scope-report.mjs` after committing or by supplying a base revision.

CI repeats these checks on pushes to `main` and pull requests targeting `main`. Do not bypass, weaken, or disable a failing check.

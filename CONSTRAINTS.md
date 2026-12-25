# CONSTRAINTS.md — HajatKita Quality Contract

All changes must preserve or tighten every threshold below. Lowering a number, deleting a rule, or adding an unauthorized exception fails `node scripts/floor-guard.mjs`.

## Floor (Non-Negotiable)
- No silenced checkers: 0 new `@ts-ignore`, `@ts-nocheck`, `@ts-expect-error`, `eslint-disable`, `biome-ignore`, `istanbul ignore`, `nosemgrep`, or `gitleaks:allow`.
- No weakened tests: 0 deleted test files, 0 added `.skip`/`.todo`/`test.fail`/`xit`/`xdescribe`, and no net removal of assertions from existing test files.
- No unfinished work: 0 new `TODO`/`FIXME` stubs, `Not implemented` throws, or empty `catch {}` blocks.
- No secret leaks: `tests/static/secrets-scan.mjs` must exit 0 with redacted locations only.
- No production DB testing: `tests/helpers/db-guard.ts` must block non-test cloud database URLs.

## Enforced Quality Bar
| Dimension | Threshold | Verification Command |
|---|---|---|
| TypeScript strictness | 0 compiler errors | `npx tsc --noEmit` |
| ESLint cleanliness | 0 errors and <= 0 warnings | `npx eslint src/ --max-warnings=0` |
| Production supply chain | <= 0 moderate/high/critical vulnerabilities | `npm audit --omit=dev --audit-level=moderate` |
| Secrets scanner | 0 matches | `npx tsx --test tests/static/secrets-scan.mjs` |
| Security headers & CSP | CSP enabled, 0 `unsafe-eval` matches | `npx tsx --test tests/static/security-headers.test.mjs` |
| Unit tests | 100% passing (0 skipped) | `npm run test:unit` |
| API & Postgres integration | 100% passing (0 skipped) | `npm run test:api` |
| Production build | exits 0 | `npm run build` |
| Tailwind production integrity | 0 invalid v4 classes, 0 purged `cute-cards.ts` classes | `npx tsx --test tests/static/tailwind-integrity.test.mjs` |
| E2E & WCAG 2.1 AA | 0 critical/serious Axe violations, 0 horizontal overflow (320px-1536px) | `npm run test:e2e` |

## Ratchet Targets (May Only Decrease)
- Explicit `any` in `src/`: <= 0 in core layers (`src/lib/`, `src/db/`, `src/server/`, `src/app/api/`, `src/context/`, `src/hooks/`).
- Raw `console.*` outside `src/lib/logger.ts`: <= 0.
- Invalid Tailwind v4/undefined classes in `src/`: <= 0.
- Purged `cute-cards.ts` utility classes in `.next/static/css/*.css`: <= 0.
- New/refactored module size in `src/server/`, `src/hooks/`, `src/context/`: <= 400 lines.

## Exceptions
None.

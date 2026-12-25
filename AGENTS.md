# AGENTS.md — HajatKita Engineering Rules

> Read [CONSTRAINTS.md](./CONSTRAINTS.md) before writing or modifying any code.

## Architecture Map
- `src/app/` — Next.js 15 App Router pages and API routes (`api/wedding/*`, `api/partner/*`, `api/auth/*`)
- `src/server/` — Server-side domain services (auth actor resolution, rate limiting, sync, RSVP, gift claims, public view)
- `src/db/` — Database schema (`schema.ts`), multi-transport PostgreSQL adapter (`index.ts`: Neon HTTPS, TCP `pg`, local `pglite://`), migrations (`migrate.ts`), lookup helpers (`find-wedding.ts`)
- `src/lib/` — Pure shared utilities (`auth-token.ts`, `env.ts`, `validation.ts`, `merge-plan-data.ts`, `sync-hash.ts`, `csv.ts`, `calculators.ts`, `logger.ts`, `utils.ts`)
- `src/context/` & `src/hooks/` — Client state providers and modular hooks (`use-cloud-sync.ts`, `ui-modal-context.tsx`)
- `src/components/` — UI primitives (`ui/modal.tsx`) and feature components
- `tests/` — Unit (`tests/unit/`), static (`tests/static/`), API/DB integration (`tests/api/`), and Playwright E2E (`tests/e2e/`)

## Verification Commands
- Fast loop: `npm run check:fast` (`floor-guard`, `tsc --noEmit`, `eslint --max-warnings=0`, `secrets-scan`)
- Per-task gate: `npm run check:task` (`check:fast` + `test:unit`)
- Full release gate: `npm run check:full` (`check:task` + `test:static` + `npm audit` + `build` + `tailwind-integrity` + `test:api` + `test:e2e`)

## Execution Rules
- Work in small, atomic vertical slices (1–5 core files per commit whenever possible).
- Use a fresh context session for unrelated tasks to avoid context rot.
- Never silently lower thresholds in `CONSTRAINTS.md` or add suppressions to get to green.
- Never touch `.env.local` or `.env`, and never read/execute/stage ad-hoc scripts under `scripts/` (only `scripts/floor-guard.mjs` is tracked).

## Negative Ratchet Rules (Strictly Forbidden)
1. **No `'unsafe-eval'`** in `Content-Security-Policy` headers.
2. **No auth tokens in `localStorage` or request `body.token`** — use HttpOnly `SameSite=Lax` cookies (and header auth for API tests only).
3. **No `Math.random()`** for invite codes or security-sensitive identifiers — use `generateSecureInviteCode()` (`crypto.randomBytes`).
4. **No client-controlled pairing columns** (`isPartnerConnected`, `partnerInfo.email`, `partner_user_email`) in `POST /api/wedding/sync`.
5. **No unscoped global `localStorage` cache keys** for authenticated users — always scope cache by normalized email.
6. **No `@ts-ignore`, `@ts-nocheck`, `@ts-expect-error`, `eslint-disable`, `test.fail`, `.skip`, `.todo`, or empty `catch {}`.**
7. **No raw `console.*` in `src/`** outside `src/lib/logger.ts`.
8. **No production DB access in tests** — always pass `tests/helpers/db-guard.ts` (`pglite://`, `localhost`, `127.0.0.1`, or `test` marker).
9. **Max 400 LOC** per new or refactored module under `src/server/`, `src/hooks/`, and `src/context/`.

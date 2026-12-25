# HajatKita Execution Checklist

## Phase 0 — Fail-Closed Harness & Governance
- [x] `AGENTS.md`, `CONSTRAINTS.md`, `tasks/plan.md`, `tasks/todo.md`, `README.md`
- [ ] `.gitignore` (`!/scripts/floor-guard.mjs`, `.tmp-e2e-db`)
- [ ] `scripts/floor-guard.mjs` + negative self-test
- [ ] Fix `tests/static/secrets-scan.mjs` (fail-closed, redacted) + negative self-test
- [ ] Fix `tests/static/run-static-checks.mjs` & `tests/run-all-tests.mjs` & `package.json` scripts
- [ ] Purge PII from active files & add `src/lib/env.ts` + `tests/unit/env.test.mjs` + `.env.example`
- [ ] Upgrade `.github/workflows/test.yml`

## Phase 1 — Supply Chain, DB Adapter, Auth & Security
- [ ] Bump `next@15.5.x`, `eslint-config-next@15.5.x`, `drizzle-orm`, `drizzle-kit`, `zod@4.x`, `postcss` override + devDeps (`@electric-sql/pglite`, `pg`, `@types/pg`)
- [ ] Multi-transport `src/db/index.ts` + `src/db/schema.ts` + `src/db/migrate.ts` + `drizzle/` migrations + `tests/helpers/db-guard.ts`
- [ ] `src/lib/auth-token.ts` v2 + `generateSecureInviteCode()` + `tests/unit/token.test.mjs`
- [ ] `src/auth.ts`, `src/server/auth/resolve-actor.ts`, disable `POST /api/auth/login` (`410`), revoke `token_version` on logout, remove passwordless form in `auth-modal.tsx`
- [ ] `src/middleware.ts` CSRF/Origin guard, strip client pairing fields in `sync`, harden `pair` & `unpair` (`sql.transaction`, `version + 1`, invite rotation, Scenario 2 isolation)
- [ ] CSP in `next.config.ts` (zero `'unsafe-eval'`), `security-headers.test.mjs`, 2MB stream cap, `src/server/rate-limit.ts`, `src/app/error.tsx` masking

## Phase 2 — Cross-Device Same-Account Guarantee & P1 Bugs
- [ ] XD-01..XD-12 (strict OCC 409, `_updatedAt`, email-scoped localStorage cache, tombstones, unique solo wedding row, profile `COALESCE` fix, sync `weddingRef`, authoritative response + `POST /api/wedding/invite-code`, `POST /api/wedding/reset`, `BroadcastChannel`/focus/online sync, logout flush order)
- [ ] Public registry serializer, `CLAIM_GIFT` `isGiftClaimable` guard, non-destructive RSVP merge, `.uuid()` & Zod schemas, redirect hydration guard
- [ ] `src/lib/csv.ts` + `activity/page.tsx` filter fix + `tests/unit/csv.test.mjs`
- [ ] `src/lib/calculators.ts` + savings components + `tests/unit/calculators.test.mjs`
- [ ] `src/lib/utils.ts` + `ceremony`, `rundown`, `guests`, `timeline`, `vendors` fixes + `tests/unit/utils.test.mjs`

## Phase 3 — Modular Architecture, Dead Code & Zero `any`
- [ ] Decompose `src/app/api/wedding/sync/route.ts` (<200 LOC) + `src/server/wedding/*`
- [ ] Decompose `src/context/wedding-context.tsx` (<=400 LOC slices)
- [ ] Delete 3 dead files, add `src/lib/logger.ts`, replace all `console.*`, eliminate `any` in core layers

## Phase 4 — Tailwind Purge Fix, WCAG 2.1 AA & SEO/Perf
- [ ] Fix `tailwind.config.ts` + replace invalid Tailwind v4 classes + `globals.css` + `tests/static/tailwind-integrity.test.mjs`
- [ ] Accessible `src/components/ui/modal.tsx` + migrate modals + UI/A11y bug fixes + contrast & labels & mobile touch targets
- [ ] Lazy-load `recharts`, SSR `generateMetadata` + HTTP 404 on `/invitation/[slug]` & `/registry/[slug]`, `robots.ts`, `sitemap.ts`

## Phase 5 — Verification & Push
- [ ] Real Postgres 14-scenario `tests/api/db-integration.test.mjs`
- [ ] Anti-theater E2E updates + `tests/e2e/cross-device-sync.spec.ts`
- [ ] All 10 release gate commands exit 0
- [ ] Update `TEST-REPORT.md`, create `walkthrough.md`, atomic commits, `git push origin main`

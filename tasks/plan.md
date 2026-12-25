# HajatKita Master Execution Plan

## Phases
- **Phase 0:** Fail-closed AI harness (`AGENTS.md`, `CONSTRAINTS.md`, `scripts/floor-guard.mjs`, fixed `secrets-scan.mjs`, `run-static-checks.mjs`, `src/lib/env.ts`, PII purge, upgraded CI workflow).
- **Phase 1:** Supply-chain CVE patch (`next@15.5.x`, `zod@4.x`, `drizzle-orm`, `postcss` override), multi-transport Postgres adapter (`Neon` / `pg` / `PGlite`), versioned schema & migrations, auth v2 token signing (no CWE-345 delimiter injection), `token_version` revocation, close passwordless login & `GET ?email&code`/`?code` bypasses, CSRF middleware, tenant isolation, pairing hardening, CSP (no `'unsafe-eval'`), 2MB stream cap, persistent Postgres rate limiter, prod error masking.
- **Phase 2:** Cross-device same-account invariants (XD-01 through XD-12), public registry serializer, `CLAIM_GIFT` guard, non-destructive RSVP merge, UUID & full-save Zod validation, CSV formula injection fix, KPR/Education calculators, formatters & page bug fixes.
- **Phase 3:** Modular decomposition of `sync/route.ts` (<200 LOC) and `wedding-context.tsx` (<=400 LOC slices), delete 3 dead files, structured PII-redacting `logger.ts`, zero `any`.
- **Phase 4:** Fix `tailwind.config.ts` content globs + replace invalid Tailwind v4 classes + `tailwind-integrity.test.mjs`, accessible `<Modal>` primitive, WCAG 2.1 AA fixes, lazy-load `recharts`, SSR `generateMetadata` & HTTP 404 on public slug routes, `robots.ts`, `sitemap.ts`.
- **Phase 5:** Real Postgres 14-scenario integration suite, anti-theater E2E suite, 6-scenario `cross-device-sync.spec.ts` (two isolated browser contexts on same account), full 10-gate verification, `TEST-REPORT.md`, `walkthrough.md`, atomic commits, and `git push origin main`.

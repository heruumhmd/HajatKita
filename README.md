# HajatKita

Aplikasi perencanaan pernikahan kolaboratif (Duo Workspace) berbasis **Next.js 15 App Router**, **React 19**, **TypeScript**, **PostgreSQL** (Neon / `pg` / PGlite lokal), **Drizzle ORM**, **NextAuth v5**, dan **Tailwind CSS**.

## Setup Lokal
1. Instal dependensi: `npm install`
2. Salin `.env.example` menjadi `.env.local` dan isi `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, dan `DATABASE_URL`.
3. Jalankan migrasi skema database: `node setup-db.mjs`
4. Jalankan server pengembangan: `npm run dev`

## Pengujian Aman (Tanpa Menyentuh DB Produksi)
Seluruh pengujian database dijaga oleh `tests/helpers/db-guard.ts`. Secara lokal, suite integrasi berjalan di atas PostgreSQL in-process (`pglite://memory` atau `pglite://./.tmp-e2e-db`); di CI berjalan di atas `postgres:16-alpine`.

- `npm run check:fast` — `floor-guard`, `tsc --noEmit`, `eslint --max-warnings=0`, `secrets-scan`
- `npm run check:task` — `check:fast` + unit tests
- `npm run check:full` — seluruh gerbang kualitas, audit keamanan, build, Tailwind integrity, API/Postgres integration, dan Playwright E2E

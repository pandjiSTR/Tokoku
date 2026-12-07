# AGENTS.md

Multi-tenant UMKM online storefront (`Next.js 15` App Router + `Supabase` Auth/Storage/PostgreSQL + `Drizzle ORM`). UI copy, validation errors, and docs are Indonesian (`<html lang="id">`).

## Commands & Verification

Run in CI order (`cloudbuild-pr.yaml`):
```sh
npm run typecheck   # tsc --noEmit
npm run lint        # eslint .
npm test            # vitest run (tests/**/*.test.ts)
npm run build       # next build (needs env vars below)
```

- **Single test file:** `npx vitest run tests/<file>.test.ts`
- **Test DB (`tests/helpers.ts`):** `createTestDb()` boots in-memory PGlite WASM and replays `drizzle/meta/_journal.json`. No live DB or `.env` needed for `npm test`.
- **Build without live Supabase:** `next build` requires `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `DATABASE_URL` (dummy values `https://x.supabase.co`, `x`, `postgresql://build:build@localhost:5432/build` work, per `cloudbuild-pr.yaml`).
- **Env file split:** Next.js reads `.env.local` (or `.env`), whereas `npm run storage:setup` and `npm run seed:demo -- --email=<registered-email> [--reset]` pass `--env-file=.env` explicitly, and `drizzle-kit` reads `DATABASE_URL` from the shell environment.
- **Migrations:** Edit `src/db/schema.ts`, run `npm run db:generate`, then `npm run db:migrate`. Do not use `npm run db:push`—custom RLS policies, `SECURITY DEFINER` functions, triggers, and Kemendagri region seeds live in `drizzle/*.sql` (`0002`, `0003`, `0005`, `0007`, `0008`, `0010`, `0011`) and are replayed by both `db:migrate` and `createTestDb()`.

## Architecture & Security Invariants

- **RLS & DB wrappers (`src/db/index.ts`):** All 24 tables have RLS enabled with zero policies for Supabase `anon`/`authenticated` Data API roles. Never import raw `db` for store/buyer queries—raw `db` is table-owner (bypasses RLS) and reserved strictly for system tasks (`src/app/register/actions.ts`, user upsert in `src/app/dashboard/actions.ts`, `src/lib/notify.ts`, `src/app/api/cron/expire/route.ts`).
  - Dashboard/member queries: `asUser(userId, tx => ...)` (`app_user`, `app.user_id`) + `getMyStore(slug)` (`src/lib/session.ts`).
  - Public storefront queries: `asAnon(tx => ...)` (`app_anon`) + `resolveTenant` / `forStore` (`src/lib/tenant.ts`).
  - Checkout & guest order tracking: `asBuyer(tokenHash, tx => ...)` (`app_buyer`, `app.order_token_hash`).
- **`postgres-js` vs `PGlite` (`src/lib/pg.ts`):** Wrap `tx.execute(...)` with `rowsOf<T>(res)` (`postgres-js` returns an array; `PGlite` returns `{ rows }`) and check SQLSTATE with `errCode(e)` (e.g. `23505`).
- **Pooler & connection limits (`src/db/index.ts`):** App `DATABASE_URL` uses Supabase Transaction pooler (port `6543`) with `prepare: false` and `max: 3`. Backups (`pg_dump`) require Session pooler (port `5432`).
- **Private store coordinates:** `store_locations` is blocked for `app_anon` and `app_buyer`. Local-delivery quotes must run server-side via `app_store_location(uuid)` (`src/lib/local-delivery.ts`, `src/app/api/shipping/route.ts`); never expose store `lat`/`lng` to clients.
- **Order money & status integrity (`src/lib/orders.ts`, `drizzle/0008_checkout_security.sql`, `drizzle/0010_m4_security.sql`):** Money is integer rupiah (`total = subtotal + shippingFee + uniqueCode`, `uniqueCode` `1..999`, partial unique index on active totals). Totals, shipping, and atomic stock reservation (`app_reserve_stock`) are server-computed; DB triggers (`orders_status_guard_trg`, `orders_fee_guard_trg`, `orders_release_stock_trg`) enforce transitions and stock release.
- **Storage (`src/lib/storage.ts`):** Uses `SUPABASE_SERVICE_ROLE_KEY` (`server-only`). Verify store membership via RLS before calling `uploadImage`, `removeImages`, or `signedProofUrl` (`payment-proofs` bucket is private; 60s signed URLs only).

## Toolchain & Deployment Quirks

- **1 GB RAM VM (`e2-micro`):** Keep `sharp.concurrency(1)` and `sharp.cache(false)` in `src/lib/image.ts`, and `max: 3` DB connections. `next.config.js` uses `output: 'standalone'`, `serverActions.bodySizeLimit: '16mb'`, and `outputFileTracingIncludes` for `sharp`.
- **CSP (`next.config.js`):** Production-only strict CSP; adding external image/font/connect origins requires updating `next.config.js`.
- **Theme preview (`src/middleware.ts`, `src/lib/storefront-theme.ts`):** Middleware strips client `x-theme-preview` headers and forwards `?pv=` only on `/s/*`; `getStoreTheme` still verifies store membership before applying preview.
- **Rate limiting (`src/lib/rate-limit.ts`):** In-memory per process; `X-Forwarded-For` is ignored unless `TRUST_PROXY=true` (behind Caddy HTTPS).
- **CI/CD (`cloudbuild.yaml`, `cloudbuild-pr.yaml`, `docs/OPERASI.md`):** PRs to `main` run `cloudbuild-pr.yaml` (verify only). Pushes to `main` trigger `cloudbuild.yaml` (checks -> Docker build/push -> `drizzle-kit migrate` -> VM metadata `image-tag` deploy); Cloud Build quota is shared, so avoid unnecessary pushes to `main`.

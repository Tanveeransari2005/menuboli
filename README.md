# MenuBoli v2.0.0

Multi-restaurant QR menus in English + हिंदी. Each restaurant signs up, adds its own dishes and photos,
prints its own QR / table tents, and receives orders (with table number) on its own WhatsApp.
Guests just scan — the menu opens in the phone browser, no app. The Android app is for owners.

- `src/` — Vite app (guest menu `/r/<slug>`, owner dashboard `/dashboard`, hidden operator console)
- `supabase/migrations/` — database, row-level security, storage rules (run once in Supabase SQL Editor)
- `public/config.js` — Supabase URL + anon key + website address (edit after deploy, no rebuild)
- `android/` — Capacitor project (in.menuboli.app); `scripts/sign.sh` signs v1+v2+v3
- `tests/` — `npm run test:sql` (RLS on real PostgreSQL 17), `npm run test:e2e` (Playwright, local stack), `node tests/e2e/app.mjs`
- `docs/manual.md` — full setup guide (also delivered as PDF)

Build: `npm install && npm run build` (web → dist/) · `npm run build:app && npx cap sync android` then
`cd android && ./gradlew assembleRelease -PmenuboliHost=<your-domain>` and `sh scripts/sign.sh`.
The console path is read from `.admin-path` (git-ignored) or `MENUBOLI_ADMIN_PATH`; only its SHA-256 ships.

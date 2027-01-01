# Threefrogs PTC — v0.8.5 Staging Bridge
**Preview-only infrastructure bridge; NOT RC2 migration, NOT v1.0.0, NOT production-ready.**

Based on GitHub snapshot commit `11681c82e47bea91b2de8e3d087a092c699a365f`.
This is intentionally an intermediate branch to validate environment isolation before replacing UI or SQL with the R2-based feature release.

## Safe deployment contract
- Git branch: `feature` only. Production remains `main`. NEVER merge this bridge into main.
- Vercel: Preview, system environment variables enabled, existing Vercel Authentication/Standard Protection kept on. No share links or protection bypass.
- Configure only Preview/feature environment variables: APP_ENV=staging, SUPABASE_URL=https://jiqxozpdprqlhwdvicnr.supabase.co, SUPABASE_ANON_KEY=publishable key copied from **staging**. Do not commit actual key or .env.
- Only current known production key fingerprint is rejected. New/other project's publishable keys cannot be identified by shape alone, so verify the key in the staging dashboard; do not test with production keys.
- Build is restricted to VERCEL=1, VERCEL_ENV=preview, VERCEL_GIT_COMMIT_REF=feature. Wrong/missing variables stop build and remove stale dist. No production fallback.
- Raw source has null config and blocks application startup. Browser CSP restricts fetch/WebSocket to the staging project. Bundled Supabase SDK is pinned at 2.121.0.
- The app's existing authentication and RLS remain essential; a publishable key is not a secret and is delivered to the browser. CSP is an extra defense, not a replacement for database policies.
- Only dist is served. `setup.sql` is retained byte-for-byte for provenance; it is legacy setup, NOT a migration script. DO NOT run it. Tests, docs, raw config and SQL are not copied into dist.

## Local QA
```sh
npm ci --ignore-scripts
npm test
```
The tests create output using fake keys, then delete it. No actual cloud connections. Optional browser regression: run `node tests/browser.cjs` with Playwright installed in a separate test environment (`PLAYWRIGHT_PATH` may point to an installed package, `CHROME` to Chromium). It intercepts all external HTTP and WebSocket traffic. Use a recent supported Node runtime (>=20). Don't set fake Vercel system vars or fake keys in a deployed environment.

## Scope and limitations
v0.8.5 domain logic and v085 RPC contract are unchanged. Data schema, payment, timers, history, bookings, voice assets, retention limits and UI remain legacy; a short staging indicator and isolated auth/audio storage are new. No public customer page/R2 migrations or production data restoration occurred. No actual Supabase access, Vercel deployment, restore or real RLS/race test has been performed for this bridge. Follow the private step-by-step guide supplied alongside this source.

# Agent notes

Multi-tenant household app. **Every domain row is scoped to `household_id`** — never query
or mutate household data without scoping to the caller's household (see
`src/lib/auth/guards.ts` → `requireHousehold()`).

- **Stack:** Next.js 16 (App Router, `src/`, `@/` alias), Drizzle + Postgres, Auth.js v5,
  Tailwind 4. Money is stored as **integer minor units (cents)** — never floats.
- **Auth:** Auth.js v5 with a Credentials provider + Drizzle adapter, JWT sessions. Gating is
  done in server components/layouts via `requireUser()` / `requireHousehold()`, not middleware.
- **DB:** schema in `src/lib/db/schema.ts`. After editing it: `npm run db:generate` then
  `npm run db:migrate`. Local dev uses native Homebrew Postgres (no Docker).
- **Verify changes** with `npm run build` (typecheck) and, for DB logic, exercise it against
  the local database before claiming done.
- **Deploy:** image built by CI → ghcr.io → pulled on a DO droplet. See `DEPLOY.md`. Don't
  add build steps that require a live DB — `next build` runs with placeholder env.

Roadmap status:
- Phase 1 foundation ✅
- Phase 2 finances ✅
- Phase 3 todos ✅
- Phase 4 Telegram group chat ✅
- Phase 5 family rhythm daily briefing ✅

Telegram/rhythm run in `src/worker/index.ts` via `npm run worker` / `npm run worker:start`.
The worker needs `TELEGRAM_BOT_TOKEN` to poll Telegram; without it, scheduler boot is safe
but bot polling is disabled.

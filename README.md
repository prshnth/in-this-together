# In This Together

A multi-tenant **household app** — a shared dashboard and Telegram-backed family helper for a
couple or family. Built for two users now (the two of us), architected to scale to many
households later: every domain row is scoped to a `household_id`, and users join households
through a `memberships` table.

## Features & roadmap

- **Phase 1 — Foundation ✅** — accounts (Auth.js, email + password), households with
  create-or-join via invite code, and a tabbed dashboard shell (Finances · Todos · Rhythm ·
  Settings).
- **Phase 2 — Finances ✅** — monthly budget: enter income, allocate it across categories
  (zero-based), save recurring bills, post them into the selected month, log expenses, and
  see what's left per category and overall.
- **Phase 3 — Todos ✅** — shared family todos with due dates, assignment, completion,
  reopening, and deletion.
- **Phase 4 — Telegram helper ✅** — a linked family Telegram group for `/spent`, `/todo`,
  `/done`, and rhythm commands.
- **Phase 5 — Family Rhythm ✅** — a daily household briefing in Telegram with rotating
  responsibilities, kids bedtime by 9 PM, and recipe suggestions that exclude red meat.

## Stack

- **Next.js 16** (App Router, Tailwind 4, `src/`, `@/` alias)
- **Drizzle ORM + PostgreSQL** — money stored as integer minor units (cents)
- **Auth.js v5** (next-auth) + Drizzle adapter — Credentials now; OAuth/magic-link drop in later
- **Luxon** (time zones), **Recharts** (charts)
- Two processes share `src/lib`: **web** (Next.js) and **worker** (grammY bot + scheduler)

## Local development

**Prerequisites:** Node 22+, and PostgreSQL (this project uses native Homebrew Postgres —
no Docker needed locally).

```bash
# 1. Postgres (one-time)
brew install postgresql@17
brew services start postgresql@17
/opt/homebrew/opt/postgresql@17/bin/createdb in_this_together

# 2. Install + configure
npm install
cp .env.example .env
#   set DATABASE_URL=postgres://<your-mac-username>@localhost:5432/in_this_together
#   set AUTH_SECRET=$(openssl rand -base64 32)
#   set TELEGRAM_BOT_TOKEN=<token from @BotFather>   # needed for Telegram/rhythm worker

# 3. Migrate + run
npm run db:migrate
npm run dev          # http://localhost:3000
npm run worker       # Telegram bot + daily rhythm scheduler
```

## Telegram setup

1. Create a bot with [@BotFather](https://t.me/BotFather) and set `TELEGRAM_BOT_TOKEN`.
2. Start the worker with `npm run worker`.
3. Add the bot to your family Telegram group.
4. In the group, send `/link <invite-code>` from Settings.
5. In private chat with the bot, each app user can send `/linkuser your@email.com`.

Bot commands: `/spent`, `/todo`, `/done`, `/today`, `/recipes`, `/skip`, and `/swap`.

## Finances workflow

The **Finances** tab opens in read-only dashboard mode for quick mobile-friendly checks of
income, budget categories, recurring bills, and expenses. Use **Edit/Add** when you need to
change budget amounts, post recurring bills, add a manual expense, delete entries, or add
categories.

Use **Finances → Recurring bills** for stable monthly expenses like rent, daycare, and
internet. Save each bill once with its category, amount, and due day, then choose the
budget month and click **Post month**. Posting is idempotent, so clicking it again for the
same month will not duplicate the generated expense.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Next.js dev server |
| `npm run build` / `npm run start` | production build / serve |
| `npm run db:generate` | generate a migration from `src/lib/db/schema.ts` |
| `npm run db:migrate` | apply pending migrations |
| `npm run db:studio` | Drizzle Studio (browse the DB) |
| `npm run worker` | Telegram worker + daily rhythm scheduler |

## Deployment

Self-hosted on a small DigitalOcean droplet: GitHub Actions builds the image → ghcr.io →
the droplet pulls and runs it behind Caddy (auto-HTTPS). See **[DEPLOY.md](DEPLOY.md)**.

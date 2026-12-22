# Jim & Nichu — Finance Tracker

A shared finance tracker for two people, six bank accounts, and one household budget.
Built with Next.js 16, Prisma, NextAuth, and Recharts.

## What it does

- **One login each**, one shared view of every account's balance.
- **Recording an expense only ever changes the balance of the account it's on** —
  balances are always derived from that account's own transactions, never stored
  as a number that can drift out of sync.
- **Nothing ever posts a transaction on its own.** A recurring rule can only
  assume a bank transfer happened — it can't know whether you actually made it,
  so showing that as real data would just be wrong. Every salary and every bill
  is a one-tap "confirm it" action used the day the real transfer happened —
  the dashboard and the Recurring page show what's due, with the amount and
  date pre-filled (editable, in case either differed) so confirming is still a
  single tap for the normal case. Jim's especially needs this since his salary
  lands anywhere from the 10th to the 26th, but it's the same for every bill:
  rent, giving, electricity, whatever — no due date, however certain it looks,
  gets to invent a transaction.
- **Monthly budgets, tracked live.** Food, Rent, Transport, Giving, and every
  other day-to-day category has a monthly ceiling — the dashboard always shows
  what's *left* this month, not the account balance, so "I only have ₹2,000
  left for Food" is a real number, not a guess.
- **The only thing that *is* automatic is reserve bookkeeping** — accruing a
  bit each period toward the three bills that aren't due every month
  (Electricity, Maintenance, Wifi). That's safe to run on its own because it
  never claims money moved; it only reshuffles how much of your *already-real*
  balance counts as spoken for, so the Bills Reserve account never shows one
  lump sum that quietly includes a bill not due for two more months. Jim's
  savings share also auto-fills Emergency Fund, then Emergency Buffer, the
  moment his salary is confirmed — the only two goals with real targets to
  fill toward.
- **Loans between your own accounts are tracked, not just remembered.** For the
  "we used some savings to cover a gap while Jim's salary was late" months —
  record it as a loan (not just a transfer) and it stays visible as owed on the
  dashboard until you reimburse it.
- **Envelopes** track long-term goals — Emergency Fund, Emergency Buffer,
  Vacation, Wedding, etc. — as pots inside your real accounts, with progress bars
  and a simple "allocate this month's deposit" flow for the ones you split by hand.
- **A passthrough category** (e.g. money that's really your mum's, just moving
  through your account for a SIP) is tracked but excluded from every spend chart.
- **Charts**: income vs. expense trend, spend by category, and budgeted-vs-actual
  for the periodic bills.
- **WhatsApp reminders** for any bill (weekly, monthly, or longer) text the
  amount due to your phone before it's due — see "WhatsApp reminders" below.

## How your accounts are mapped

| Account | Role |
|---|---|
| Nichu — ICICI | **Spending** — every monthly budget (Food, Transport, Leisure) and every month-to-month bill (Rent, Church Giving, Pastor Giving, Cleaning Lady, Car Cleaning) is paid from here. Nichu's salary and any irregular income (school work, gifts) land here directly. |
| Nichu — HDFC | **Bills Reserve** — only the three bills that aren't due every month: Electricity, Maintenance, Wifi. Each quietly accrues its share between due dates and is paid straight from here, never needing to pass through ICICI. |
| Nichu — SBI | **Long-term Savings & Goals** — the matured PPF lump (amount unknown — set it once you check) plus every goal with no monthly rhythm: Purchase Planning, Vacation, Wedding, Big Purchase, Conference. Hand-allocated whenever a deposit lands. |
| Jim — IndusInd | Income landing — his salary lands here, then splits on confirm. |
| Jim — HDFC | **Family Savings** — the leftover from Jim's salary lands here every month and auto-fills Emergency Fund (₹1L), then Emergency Buffer (₹4L), since those are the only two goals with a real target. |
| Jim — SBI | Dormant — worth considering closing. |

None of this is hard-coded — every account, category, envelope, and recurring
rule is just data. Rename, re-purpose, or restructure any of it from the app
itself (Accounts / Goals / Recurring pages) as your real life changes.

## Local development

```bash
npm install
cp .env.example .env   # then fill in DATABASE_URL and AUTH_SECRET (see below)
npx prisma migrate dev
npm run db:seed
npm run dev
```

Open http://localhost:3000 — the seed script prints two login emails and
generated passwords. **Change both passwords, and Jim's placeholder email,
immediately after your first login.**

### Environment variables

| Variable | Local dev | Production |
|---|---|---|
| `DATABASE_URL` | `file:./dev.db` (SQLite, zero setup) | Your Postgres connection string |
| `AUTH_SECRET` | any random string — generate with `openssl rand -base64 33` | a **different**, secret random string |

## Deploying it so you can both use it from your own phones

The app needs two things: **somewhere to run** and **a database that's up all the
time** (SQLite's local file won't survive between requests on serverless
hosting). The simplest free path:

1. **Database — [Neon](https://neon.tech)** (or Supabase, or Vercel Postgres):
   create a free Postgres project, copy its connection string.
2. In `prisma/schema.prisma`, change the datasource block:
   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```
3. **Hosting — [Vercel](https://vercel.com):** import this repo, set the
   environment variables above (`DATABASE_URL` = your Neon string, `AUTH_SECRET`
   = a fresh random value), and deploy. The build itself runs
   `prisma migrate deploy` (see `package.json`), so every deploy applies any
   pending migrations automatically — nothing to run by hand for that part.
4. Seed the production database once, from wherever you're deploying from
   (if you can open a direct Postgres connection to Neon — most laptops/CI
   can, this sandbox's network policy couldn't):
   ```bash
   DATABASE_URL="<your neon url>" npm run db:seed
   ```
   If nothing you have access to can reach Neon directly, set
   `ADMIN_SEED_SECRET` on Vercel (see `.env.example`), redeploy, then hit
   the app's own bootstrap endpoint instead — it does the same seeding
   through the running app, which *can* reach the database:
   ```bash
   curl -X POST https://<your-app>.vercel.app/api/admin/seed \
     -H "Authorization: Bearer <ADMIN_SEED_SECRET>"
   ```
   Either way it's safe to run more than once — it refuses to do anything
   if a user already exists, so it never duplicates accounts or categories.
5. Log in with the printed/returned credentials, change both passwords, and
   update Jim's email to his real one (Accounts → you'll want a small
   "change password" step — see Roadmap below, or update directly via
   `npx prisma studio` for now).

### Starting over

`/admin/seed` (same `ADMIN_SEED_SECRET`) also has a "Wipe everything and
rebuild" button — deletes every account, category, envelope, recurring rule,
transaction, and loan, then rebuilds the household structure from the current
code. The two logins are left untouched, so nobody needs new credentials.
There's no undo, which is the point when you mean to start fresh.

## WhatsApp reminders

A daily job (`vercel.json` cron → `/api/cron/reminders`, 8pm IST) checks every
recurring bill with a reminder turned on (Recurring page → the "Reminder"
column) and texts whoever's configured the amount and which account it's due
from — e.g. *"🔔 Rent — ₹21,000.00 due today (Spending (ICICI))."*

It sends via [CallMeBot](https://www.callmebot.com/blog/free-api-whatsapp-messages/),
a free personal-use WhatsApp API — no business account, no phone verification,
just a one-time opt-in per phone:

1. From **your** phone (Nichu), add the CallMeBot contact and send it the
   exact message `I allow callmebot to send me messages` on WhatsApp — it
   replies with an API key.
2. Do the same from **Jim's** phone.
3. Set four env vars on Vercel: `NICHU_WHATSAPP_PHONE`, `NICHU_CALLMEBOT_APIKEY`,
   `JIM_WHATSAPP_PHONE`, `JIM_CALLMEBOT_APIKEY` (see `.env.example` for the
   phone number format — country code, no `+` or spaces).
4. Set `CRON_SECRET` to a random value too (`openssl rand -base64 33`) —
   Vercel sends it automatically to authenticate its own cron calls, so no
   one else can trigger your reminders.

CallMeBot is rate-limited and unofficial, which is fine for two people's bill
reminders — if you'd rather use an official, paid provider (Twilio's WhatsApp
Business API), the sending logic is isolated in `src/lib/whatsapp.ts` so
swapping it out doesn't touch anything else.

You can trigger a check manually any time by visiting
`https://<your-app>/api/cron/reminders?` with the `Authorization: Bearer <CRON_SECRET>`
header (e.g. `curl -H "Authorization: Bearer <secret>" https://<your-app>/api/cron/reminders`) —
useful for testing before your first real due date arrives.

## Project structure

- `prisma/schema.prisma` — the whole data model (accounts, categories,
  envelopes, envelope entries, recurring rules, transactions), documented
  inline.
- `src/lib/recurring.ts` — the automation: accrues bill reserves monthly and
  posts due transactions, called from the dashboard on every load.
- `src/lib/balances.ts` / `src/lib/queries.ts` — all balances and report
  numbers are computed from the transaction ledger, never stored redundantly.
- `src/app/actions/*` — every mutation (add transaction, transfer, allocate to
  an envelope, add/edit a recurring rule) as a Server Action.
- `src/app/*` — one route per page (dashboard, accounts, envelopes, recurring,
  reports).

## Roadmap / not built yet

- **AI-generated financial insights** — deliberately left for v2 once real data
  is flowing; would read your envelopes/trend data and call the Claude API for
  a plain-English summary and suggestions.
- **CSV/bank-statement import** — v1 is manual entry (plus automatic recurring
  postings); a periodic import to catch anything missed is a natural v2.
- **Change-password UI** — for now, update via `npx prisma studio` or by
  re-running the seed script's hashing logic; a proper settings page is a small
  follow-up.
- **Investing tracker** — once PPF/other investment amounts are known, a
  dedicated "Investments" section (separate from the day-to-day envelopes) would
  make sense.

---

This is a from-scratch build with no separate design spec — the schema,
pages, and automation above **are** the spec. Adjust freely; nothing about the
account roles or category list is fixed by the code.

# CHANGE MYSELF – 90 DAYS

A production-ready Personal Discipline, Daily Routine, Learning Tracker, Focus Timer, Private Journal, and Monthly Finance Tracker built with **Next.js (App Router) + TypeScript + Tailwind CSS + Shadcn/Radix UI + Supabase (Auth, PostgreSQL, RLS) + Recharts + PWA & Web Push**.

Every user gets their own isolated account where **everything is customizable**: challenge duration/start date, timezone, wake/sleep/phone-free cutoffs, meal timings & gaps, P1–P5 & S1–S5 targets, custom categories, recurring tasks, reminders, currency, monthly budgets, finance categories, and accounts.

---

## Features

- **Real Supabase Auth**: Registration, Login, Logout, Forgot Password, Password Recovery, Password Update, Email Update, Protected Routes (`src/proxy.ts`).
- **Strict Row Level Security (RLS)**: Enabled across all 19 user-owned tables with ownership verification triggers.
- **Tab Menu & Mobile-First Shell**: Desktop sidebar + Mobile 5-tab bottom navigation bar (`Home`, `Routine`, `Learn`, `Finance`, `More`) + in-page horizontal tab strips across every module.
- **Home Dashboard**: Day X / 90 header, Daily Routine %, Discipline %, Learning Today, Monthly Kharcha vs Budget, What to Do Next card, Quick Actions.
- **My Routine & Timeline**: Recurring task definitions separate from immutable daily occurrence snapshots (editing tomorrow never rewrites yesterday). Current-time marker, overdue pending alerts (no fake auto-completion), P1–P5 check-ins, meal gap check, and audit log (`task_completion_logs`).
- **Learning (S1–S5) & Crash-Recoverable Focus Timer**: Full Stack, Technical Knowledge, DSA Concepts, DSA Practice (problem URL, platform, topic, difficulty), Morning/Night Meditation tracked separately, and Supabase-persisted Focus Timer with duplicate prevention and heartbeat-based inactive-gap protection.
- **Finance / Monthly Kharcha Tracker**: Monthly expense & income tracking, month switcher, overall & per-category budgets, custom categories & wallets/accounts, recurring bills with one-click logging, daily spending & 6-month trend charts, payment method breakdown, budget threshold alerts, and CSV export.
- **Progress & 90-Day Analytics**: 7d/30d/90d filters, 90-day calendar heatmap (missed days visible), separates Task Completion Rate, Days Completed (≥80%), Habit Consistency, and Learning Target Achievement.
- **Private Journal & Weekly Review**: 5 reflection prompts, mood & energy ratings (1–5), auto-calculated weekly review + personal reflection.
- **Notifications & Web Push**: In-app notification center, Snooze (5/10/15/30m), Mark Done from alerts, Service Worker Web Push subscriptions, and cron-protected `/api/notifications/dispatch` endpoint.
- **PWA Support**: Web manifest, icons, service worker caching, and installable mobile experience.

---

## 1. Local Setup

### Prerequisites
- Node.js 20+
- A [Supabase](https://supabase.com) project

### Install & Configure

```bash
npm install
cp .env.example .env.local
```

Fill in `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Optional for closed-app Web Push reminders:
# Generate with: npx web-push generate-vapid-keys
NEXT_PUBLIC_VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:you@example.com
CRON_SECRET=replace_with_a_long_random_secret
```

### Run Database Migrations

Open **Supabase Dashboard → SQL Editor** and run in order:
1. `supabase/migrations/0001_initial_schema.sql` (19 tables, triggers, indexes, RLS policies)
2. `supabase/migrations/0002_cron_and_helpers.sql` (audit log immutability, cross-table ownership guards, optional `pg_cron` schedule)

### Configure Supabase Auth URLs

In **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL**: `http://localhost:3000` (or your production domain)
- **Redirect URLs**:
  - `http://localhost:3000/auth/callback`
  - `https://YOUR-DOMAIN/auth/callback`

### Start Development Server

```bash
npm run dev
```

Open `http://localhost:3000`. If Supabase env vars are not yet configured, the app transparently redirects to `/setup` with setup instructions instead of faking a connection.

---

## 2. Background Web Push Reminders

Browser timers cannot reliably deliver reminders when the app is closed. To enable real background reminders:
1. Generate VAPID keys: `npx web-push generate-vapid-keys`.
2. Add `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, and `CRON_SECRET` to your environment.
3. Deploy the app, then schedule a per-minute POST request to `https://YOUR-DOMAIN/api/notifications/dispatch` with header `Authorization: Bearer YOUR_CRON_SECRET` (see the commented `pg_cron` + `pg_net` snippet at the bottom of `supabase/migrations/0002_cron_and_helpers.sql`).
4. In the app, go to **Settings → Notifications → Enable Browser / Web Push**.

---

## 3. Production Build & Deployment (Vercel)

```bash
npm run typecheck
npm run lint
npm run build
```

Deploy to Vercel, add all environment variables from `.env.example`, update `NEXT_PUBLIC_APP_URL`, and add your production `/auth/callback` URL in Supabase Auth settings.

---

## Security Notes

- `SUPABASE_SERVICE_ROLE_KEY` is imported **only** in `src/lib/supabase/admin.ts` (guarded with `server-only`) and used solely by `/api/notifications/dispatch` (cron secret protected) and `/api/account/delete` (authenticated user self-delete).
- Never commit `.env.local` or secret keys.
- All user-owned tables enforce `auth.uid() = user_id` (or `id`) via Row Level Security.

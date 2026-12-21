-- CHANGE MYSELF – 90 DAYS
-- Complete relational schema with strict Row Level Security (RLS)
-- Covers: Profiles, Challenges, Dynamic Tasks & Occurrences, Audit Logs,
--         Focus Sessions, Learning Logs (S1-S5), DSA Problems, Journal,
--         Daily/Weekly Reviews, Notifications & Web Push, and Finance Tracker.

create extension if not exists "pgcrypto";

-- ============================================================================
-- Helper trigger: auto-update updated_at
-- ============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ============================================================================
-- 1. profiles
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default '',
  avatar_url text,
  timezone text not null default 'Asia/Kolkata',
  currency text not null default 'INR',
  currency_symbol text not null default '₹',
  onboarding_completed boolean not null default false,

  -- Configurable personal schedule defaults (editable per user)
  wake_time time not null default '06:00',
  phone_free_until time not null default '07:00',
  sleep_time time not null default '23:30',
  pre_sleep_phone_cutoff time not null default '22:30',
  breakfast_time time not null default '09:30',
  lunch_time time not null default '15:00',
  dinner_time time not null default '20:00',
  min_meal_gap_minutes integer not null default 240 check (min_meal_gap_minutes >= 60 and min_meal_gap_minutes <= 720),

  -- Configurable daily targets
  daily_fullstack_minutes integer not null default 60 check (daily_fullstack_minutes >= 0 and daily_fullstack_minutes <= 600),
  daily_tech_minutes integer not null default 30 check (daily_tech_minutes >= 0 and daily_tech_minutes <= 600),
  daily_dsa_concept_minutes integer not null default 60 check (daily_dsa_concept_minutes >= 0 and daily_dsa_concept_minutes <= 600),
  daily_dsa_practice_minutes integer not null default 60 check (daily_dsa_practice_minutes >= 0 and daily_dsa_practice_minutes <= 600),
  daily_meditation_morning_minutes integer not null default 5 check (daily_meditation_morning_minutes >= 0 and daily_meditation_morning_minutes <= 180),
  daily_meditation_night_minutes integer not null default 5 check (daily_meditation_night_minutes >= 0 and daily_meditation_night_minutes <= 180),
  daily_exercise_minutes integer not null default 45 check (daily_exercise_minutes >= 0 and daily_exercise_minutes <= 360),

  -- Monthly finance default
  default_monthly_budget numeric(12, 2) not null default 15000 check (default_monthly_budget >= 0),

  -- Private P3 commitment defaults (customizable, never exposed publicly)
  private_commitment_title text not null default 'Personal Commitment',
  private_commitment_note text,

  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 2. challenges
-- ============================================================================
create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'CHANGE MYSELF – 90 DAYS',
  description text,
  start_date date not null default current_date,
  end_date date not null,
  duration_days integer not null default 90 check (duration_days >= 1 and duration_days <= 1095),
  status text not null default 'active' check (status in ('active', 'completed', 'paused', 'archived', 'restarted')),
  is_active boolean not null default true,
  restarted_from_id uuid references public.challenges(id) on delete set null,
  restart_reason text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint chk_challenge_dates check (end_date >= start_date)
);

create index if not exists idx_challenges_user_active on public.challenges(user_id, is_active);
create trigger trg_challenges_updated_at
  before update on public.challenges
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 3. task_categories
-- ============================================================================
create table if not exists public.task_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code text not null,
  name text not null,
  group_type text not null default 'custom' check (group_type in ('discipline', 'learning', 'fitness', 'meditation', 'personal', 'custom')),
  description text,
  icon text not null default 'check-circle',
  color_token text not null default 'primary',
  daily_target_minutes integer not null default 0 check (daily_target_minutes >= 0 and daily_target_minutes <= 720),
  sort_order integer not null default 0,
  is_private boolean not null default false,
  is_system boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint uq_task_categories_user_code unique (user_id, code)
);

create index if not exists idx_task_categories_user on public.task_categories(user_id, is_active, sort_order);
create trigger trg_task_categories_updated_at
  before update on public.task_categories
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 4. tasks (recurring definitions — separate from daily occurrences)
-- ============================================================================
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_id uuid references public.challenges(id) on delete set null,
  category_id uuid references public.task_categories(id) on delete set null,
  task_code text,
  title text not null,
  description text,
  start_time time,
  end_time time,
  target_duration_minutes integer not null default 30 check (target_duration_minutes >= 0 and target_duration_minutes <= 720),
  recurrence_type text not null default 'daily' check (recurrence_type in ('daily', 'weekdays', 'weekends', 'weekly', 'custom', 'once')),
  recurrence_days integer[] not null default array[0,1,2,3,4,5,6],
  effective_from date not null default current_date,
  effective_until date,
  once_date date,
  reminder_enabled boolean not null default true,
  reminder_minutes_before integer not null default 0 check (reminder_minutes_before >= 0 and reminder_minutes_before <= 180),
  reminder_time time,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  is_private boolean not null default false,
  is_active boolean not null default true,
  is_paused boolean not null default false,
  sort_order integer not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  retired_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_tasks_user_active on public.tasks(user_id, is_active, is_paused, start_time);
create index if not exists idx_tasks_category on public.tasks(category_id);
create trigger trg_tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 5. task_occurrences (daily immutable-snapshot instances)
-- ============================================================================
create table if not exists public.task_occurrences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_id uuid references public.challenges(id) on delete set null,
  task_id uuid references public.tasks(id) on delete set null,
  category_id uuid references public.task_categories(id) on delete set null,
  task_date date not null,

  -- Snapshots so changing tomorrow's schedule NEVER rewrites yesterday's history
  title_snapshot text not null,
  description_snapshot text,
  category_code_snapshot text,
  category_group_snapshot text,
  priority_snapshot text not null default 'medium',
  scheduled_start_time time,
  scheduled_end_time time,
  target_duration_minutes integer not null default 0,
  is_private boolean not null default false,

  -- User-recorded actuals & status
  status text not null default 'upcoming' check (status in ('upcoming', 'in_progress', 'completed', 'missed', 'skipped')),
  completed_at timestamptz,
  actual_duration_minutes integer check (actual_duration_minutes is null or (actual_duration_minutes >= 0 and actual_duration_minutes <= 1440)),
  actual_time_value time,
  phone_free_maintained boolean,
  notes text,
  metadata jsonb not null default '{}'::jsonb,
  sort_order integer not null default 0,

  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint uq_task_occurrences_task_date unique (task_id, task_date)
);

create index if not exists idx_task_occurrences_user_date on public.task_occurrences(user_id, task_date, scheduled_start_time);
create index if not exists idx_task_occurrences_user_status on public.task_occurrences(user_id, status, task_date);
create index if not exists idx_task_occurrences_challenge_date on public.task_occurrences(challenge_id, task_date);
create trigger trg_task_occurrences_updated_at
  before update on public.task_occurrences
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 6. task_completion_logs (immutable status audit history)
-- ============================================================================
create table if not exists public.task_completion_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete set null,
  occurrence_id uuid references public.task_occurrences(id) on delete set null,
  task_date date not null,
  previous_status text,
  new_status text not null check (new_status in ('upcoming', 'in_progress', 'completed', 'missed', 'skipped')),
  note text,
  source text not null default 'manual' check (source in ('manual', 'timer', 'notification', 'review', 'system')),
  actual_duration_minutes integer,
  changed_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_completion_logs_user_date on public.task_completion_logs(user_id, task_date desc);
create index if not exists idx_completion_logs_occurrence on public.task_completion_logs(occurrence_id);

-- ============================================================================
-- 7. focus_sessions (crash-recoverable, deduped timer sessions)
-- ============================================================================
create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_id uuid references public.challenges(id) on delete set null,
  task_id uuid references public.tasks(id) on delete set null,
  occurrence_id uuid references public.task_occurrences(id) on delete set null,
  category_id uuid references public.task_categories(id) on delete set null,
  client_session_key text not null,
  title text not null,
  session_type text not null default 'study' check (session_type in ('study', 'dsa', 'meditation', 'exercise', 'focus')),
  session_date date not null default current_date,
  target_seconds integer not null default 3600 check (target_seconds >= 0 and target_seconds <= 43200),
  accumulated_seconds integer not null default 0 check (accumulated_seconds >= 0 and accumulated_seconds <= 86400),
  started_at timestamptz not null default timezone('utc', now()),
  last_resumed_at timestamptz,
  paused_at timestamptz,
  ended_at timestamptz,
  status text not null default 'running' check (status in ('running', 'paused', 'completed', 'abandoned')),
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint uq_focus_sessions_client_key unique (user_id, client_session_key)
);

create index if not exists idx_focus_sessions_user_date on public.focus_sessions(user_id, session_date desc);
create index if not exists idx_focus_sessions_user_status on public.focus_sessions(user_id, status);
create trigger trg_focus_sessions_updated_at
  before update on public.focus_sessions
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 8. learning_logs (S1, S2, S3, S5 & custom learning records)
-- ============================================================================
create table if not exists public.learning_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_id uuid references public.challenges(id) on delete set null,
  category_id uuid references public.task_categories(id) on delete set null,
  task_id uuid references public.tasks(id) on delete set null,
  focus_session_id uuid references public.focus_sessions(id) on delete set null,
  log_date date not null default current_date,
  track_code text not null default 'S1',
  topic text not null,
  subtopic text,
  concepts_studied text,
  difficulty text check (difficulty is null or difficulty in ('beginner', 'easy', 'medium', 'hard', 'advanced')),
  resources text[] not null default array[]::text[],
  duration_minutes integer not null default 0 check (duration_minutes >= 0 and duration_minutes <= 1440),
  session_slot text check (session_slot is null or session_slot in ('morning', 'afternoon', 'evening', 'night', 'general')),
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_learning_logs_user_date on public.learning_logs(user_id, log_date desc);
create index if not exists idx_learning_logs_track on public.learning_logs(user_id, track_code, log_date desc);
create trigger trg_learning_logs_updated_at
  before update on public.learning_logs
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 9. dsa_problems (S4 problem solving log)
-- ============================================================================
create table if not exists public.dsa_problems (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_id uuid references public.challenges(id) on delete set null,
  solved_date date not null default current_date,
  problem_name text not null,
  platform text not null default 'LeetCode',
  topic text not null default 'Arrays',
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  status text not null default 'solved' check (status in ('attempted', 'solved', 'revisit')),
  problem_url text,
  time_spent_minutes integer not null default 0 check (time_spent_minutes >= 0 and time_spent_minutes <= 720),
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_dsa_problems_user_date on public.dsa_problems(user_id, solved_date desc);
create index if not exists idx_dsa_problems_status on public.dsa_problems(user_id, status);
create trigger trg_dsa_problems_updated_at
  before update on public.dsa_problems
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 10. journal_entries (private daily self-review)
-- ============================================================================
create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_id uuid references public.challenges(id) on delete set null,
  entry_date date not null default current_date,
  achieved text not null default '',
  failed_to_complete text not null default '',
  learned text not null default '',
  distracted_by text not null default '',
  improve_tomorrow text not null default '',
  mood_rating integer check (mood_rating is null or (mood_rating >= 1 and mood_rating <= 5)),
  energy_rating integer check (energy_rating is null or (energy_rating >= 1 and energy_rating <= 5)),
  extra_notes text,
  is_private boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint uq_journal_entries_user_date unique (user_id, entry_date)
);

create index if not exists idx_journal_entries_user_date on public.journal_entries(user_id, entry_date desc);
create trigger trg_journal_entries_updated_at
  before update on public.journal_entries
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 11. daily_reviews (P5 daily & weekly reviews)
-- ============================================================================
create table if not exists public.daily_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_id uuid references public.challenges(id) on delete set null,
  review_type text not null default 'daily' check (review_type in ('daily', 'weekly')),
  period_start date not null,
  period_end date not null,
  commitment_status text not null default 'committed' check (commitment_status in ('committed', 'partial', 'missed')),
  total_tasks integer not null default 0,
  completed_tasks integer not null default 0,
  missed_tasks integer not null default 0,
  skipped_tasks integer not null default 0,
  completion_rate numeric(5, 2) not null default 0,
  learning_minutes integer not null default 0,
  dsa_solved_count integer not null default 0,
  meditation_minutes integer not null default 0,
  exercise_minutes integer not null default 0,
  sleep_goal_met boolean,
  phone_free_met boolean,
  reflection text,
  accountability_note text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint uq_daily_reviews_user_type_period unique (user_id, review_type, period_start)
);

create index if not exists idx_daily_reviews_user_period on public.daily_reviews(user_id, review_type, period_start desc);
create trigger trg_daily_reviews_updated_at
  before update on public.daily_reviews
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 12. notification_preferences
-- ============================================================================
create table if not exists public.notification_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  browser_enabled boolean not null default false,
  push_enabled boolean not null default false,
  in_app_enabled boolean not null default true,
  sound_enabled boolean not null default true,
  wake_reminder boolean not null default true,
  learning_reminder boolean not null default true,
  dsa_reminder boolean not null default true,
  meal_reminders boolean not null default true,
  exercise_reminder boolean not null default true,
  meditation_reminder boolean not null default true,
  sleep_reminder boolean not null default true,
  journal_reminder boolean not null default true,
  journal_reminder_time time not null default '22:00',
  finance_budget_alerts boolean not null default true,
  quiet_hours_start time,
  quiet_hours_end time,
  default_snooze_minutes integer not null default 10 check (default_snooze_minutes in (5, 10, 15, 30)),
  timezone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger trg_notification_preferences_updated_at
  before update on public.notification_preferences
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 13. push_subscriptions
-- ============================================================================
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  user_agent text,
  device_label text,
  is_active boolean not null default true,
  last_success_at timestamptz,
  last_error text,
  failure_count integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint uq_push_subscriptions_user_endpoint unique (user_id, endpoint)
);

create index if not exists idx_push_subscriptions_active on public.push_subscriptions(user_id, is_active);
create trigger trg_push_subscriptions_updated_at
  before update on public.push_subscriptions
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 14. notifications (in-app center, scheduled queue, snooze & history)
-- ============================================================================
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete set null,
  occurrence_id uuid references public.task_occurrences(id) on delete set null,
  type text not null default 'task_reminder' check (type in ('task_reminder', 'snoozed', 'journal', 'weekly_review', 'finance_budget', 'challenge', 'system')),
  title text not null,
  body text not null,
  action_url text default '/routine',
  scheduled_for timestamptz not null default timezone('utc', now()),
  snoozed_until timestamptz,
  delivered_at timestamptz,
  read_at timestamptz,
  status text not null default 'scheduled' check (status in ('scheduled', 'sent', 'delivered', 'read', 'snoozed', 'completed', 'dismissed', 'failed')),
  dedupe_key text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint uq_notifications_dedupe unique (user_id, dedupe_key)
);

create index if not exists idx_notifications_user_created on public.notifications(user_id, scheduled_for desc);
create index if not exists idx_notifications_due on public.notifications(status, scheduled_for) where status in ('scheduled', 'snoozed');
create trigger trg_notifications_updated_at
  before update on public.notifications
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 15. finance_categories (customizable expense & income categories per user)
-- ============================================================================
create table if not exists public.finance_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null default 'expense' check (type in ('expense', 'income')),
  icon text not null default 'wallet',
  monthly_limit numeric(12, 2) not null default 0 check (monthly_limit >= 0),
  sort_order integer not null default 0,
  is_default boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint uq_finance_categories_user_name_type unique (user_id, name, type)
);

create index if not exists idx_finance_categories_user on public.finance_categories(user_id, type, is_active, sort_order);
create trigger trg_finance_categories_updated_at
  before update on public.finance_categories
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 16. finance_accounts (wallets / bank / UPI / cash per user)
-- ============================================================================
create table if not exists public.finance_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  account_type text not null default 'upi' check (account_type in ('cash', 'upi', 'bank', 'card', 'wallet', 'savings')),
  opening_balance numeric(12, 2) not null default 0,
  is_default boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint uq_finance_accounts_user_name unique (user_id, name)
);

create index if not exists idx_finance_accounts_user on public.finance_accounts(user_id, is_active);
create trigger trg_finance_accounts_updated_at
  before update on public.finance_accounts
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 17. finance_recurring (monthly/weekly/yearly recurring bills & income)
-- ============================================================================
create table if not exists public.finance_recurring (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references public.finance_categories(id) on delete set null,
  account_id uuid references public.finance_accounts(id) on delete set null,
  type text not null default 'expense' check (type in ('expense', 'income')),
  title text not null,
  amount numeric(12, 2) not null check (amount > 0),
  payment_method text not null default 'upi' check (payment_method in ('upi', 'cash', 'card', 'bank', 'other')),
  frequency text not null default 'monthly' check (frequency in ('weekly', 'monthly', 'yearly')),
  day_of_month integer not null default 1 check (day_of_month >= 1 and day_of_month <= 31),
  next_due_date date not null default current_date,
  last_logged_date date,
  auto_remind boolean not null default true,
  is_active boolean not null default true,
  note text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_finance_recurring_user_due on public.finance_recurring(user_id, is_active, next_due_date);
create trigger trg_finance_recurring_updated_at
  before update on public.finance_recurring
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 18. finance_transactions (daily expenses & income)
-- ============================================================================
create table if not exists public.finance_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references public.finance_categories(id) on delete set null,
  account_id uuid references public.finance_accounts(id) on delete set null,
  recurring_id uuid references public.finance_recurring(id) on delete set null,
  type text not null default 'expense' check (type in ('expense', 'income')),
  amount numeric(12, 2) not null check (amount > 0),
  title text not null,
  payment_method text not null default 'upi' check (payment_method in ('upi', 'cash', 'card', 'bank', 'other')),
  transaction_date date not null default current_date,
  tags text[] not null default array[]::text[],
  note text,
  is_recurring_instance boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_finance_transactions_user_date on public.finance_transactions(user_id, transaction_date desc);
create index if not exists idx_finance_transactions_user_type_date on public.finance_transactions(user_id, type, transaction_date desc);
create index if not exists idx_finance_transactions_category on public.finance_transactions(category_id);
create trigger trg_finance_transactions_updated_at
  before update on public.finance_transactions
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 19. finance_budgets (overall & per-category monthly budgets)
-- ============================================================================
create table if not exists public.finance_budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  month_key text not null check (month_key ~ '^\d{4}-\d{2}$'),
  category_id uuid references public.finance_categories(id) on delete cascade,
  budget_amount numeric(12, 2) not null check (budget_amount >= 0),
  alert_threshold_percent integer not null default 80 check (alert_threshold_percent >= 10 and alert_threshold_percent <= 100),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create unique index if not exists uq_finance_budgets_user_month_cat
  on public.finance_budgets(user_id, month_key, coalesce(category_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index if not exists idx_finance_budgets_user_month on public.finance_budgets(user_id, month_key);
create trigger trg_finance_budgets_updated_at
  before update on public.finance_budgets
  for each row execute function public.set_updated_at();

-- ============================================================================
-- Auto-create profile & notification_preferences on new auth user signup
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;

  insert into public.notification_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- Row Level Security (RLS) on EVERY user-owned table
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.challenges enable row level security;
alter table public.task_categories enable row level security;
alter table public.tasks enable row level security;
alter table public.task_occurrences enable row level security;
alter table public.task_completion_logs enable row level security;
alter table public.focus_sessions enable row level security;
alter table public.learning_logs enable row level security;
alter table public.dsa_problems enable row level security;
alter table public.journal_entries enable row level security;
alter table public.daily_reviews enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.notifications enable row level security;
alter table public.finance_categories enable row level security;
alter table public.finance_accounts enable row level security;
alter table public.finance_recurring enable row level security;
alter table public.finance_transactions enable row level security;
alter table public.finance_budgets enable row level security;

-- profiles (uses id = auth.uid())
drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select using ((select auth.uid()) = id);
create policy "profiles_insert_own" on public.profiles for insert with check ((select auth.uid()) = id);
create policy "profiles_update_own" on public.profiles for update using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "profiles_delete_own" on public.profiles for delete using ((select auth.uid()) = id);

-- Standard SELECT / INSERT / UPDATE / DELETE policies on all user_id tables
do $$
declare
  tbl text;
  tables text[] := array[
    'challenges',
    'task_categories',
    'tasks',
    'task_occurrences',
    'task_completion_logs',
    'focus_sessions',
    'learning_logs',
    'dsa_problems',
    'journal_entries',
    'daily_reviews',
    'notification_preferences',
    'push_subscriptions',
    'notifications',
    'finance_categories',
    'finance_accounts',
    'finance_recurring',
    'finance_transactions',
    'finance_budgets'
  ];
begin
  foreach tbl in array tables loop
    execute format('drop policy if exists %I on public.%I', tbl || '_select_own', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_insert_own', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_update_own', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_delete_own', tbl);

    execute format(
      'create policy %I on public.%I for select using ((select auth.uid()) = user_id)',
      tbl || '_select_own', tbl
    );
    execute format(
      'create policy %I on public.%I for insert with check ((select auth.uid()) = user_id)',
      tbl || '_insert_own', tbl
    );
    execute format(
      'create policy %I on public.%I for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      tbl || '_update_own', tbl
    );
    execute format(
      'create policy %I on public.%I for delete using ((select auth.uid()) = user_id)',
      tbl || '_delete_own', tbl
    );
  end loop;
end $$;

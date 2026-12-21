-- CHANGE MYSELF – 90 DAYS
-- Migration 0003: Per-user customizable plans, journal questions, and streak restart rules.
-- Purely additive: preserves 100% of existing user data without modifying or deleting any rows.

alter table public.profiles
  add column if not exists plan_mode text not null default 'custom'
    check (plan_mode in ('preset', 'custom', 'blank')),
  add column if not exists custom_journal_questions jsonb not null default '[
    {"id":"achieved","label":"What did I achieve today?","placeholder":"Wins, completed habits, goals hit...","required":false},
    {"id":"failed","label":"What did I fail to complete?","placeholder":"Tasks missed and honest reasons...","required":false},
    {"id":"learned","label":"What did I learn?","placeholder":"Insights or personal lessons...","required":false},
    {"id":"distracted","label":"What distracted me?","placeholder":"Phone, low energy, environment...","required":false},
    {"id":"improve","label":"What should I improve tomorrow?","placeholder":"One clear adjustment for tomorrow...","required":false}
  ]'::jsonb,
  add column if not exists streak_rule_mode text not null default 'completion_percent'
    check (streak_rule_mode in ('completion_percent', 'critical_tasks', 'both')),
  add column if not exists streak_threshold_percent integer not null default 80
    check (streak_threshold_percent >= 1 and streak_threshold_percent <= 100),
  add column if not exists streak_break_action text not null default 'notify'
    check (streak_break_action in ('notify', 'prompt_restart', 'streak_only'));

alter table public.challenges
  add column if not exists streak_rule_mode text not null default 'completion_percent'
    check (streak_rule_mode in ('completion_percent', 'critical_tasks', 'both')),
  add column if not exists streak_threshold_percent integer not null default 80
    check (streak_threshold_percent >= 1 and streak_threshold_percent <= 100),
  add column if not exists streak_break_action text not null default 'notify'
    check (streak_break_action in ('notify', 'prompt_restart', 'streak_only'));

alter table public.tasks
  add column if not exists is_streak_critical boolean not null default false,
  add column if not exists streak_critical_note text;

alter table public.task_occurrences
  add column if not exists is_streak_critical_snapshot boolean not null default false;

alter table public.journal_entries
  add column if not exists custom_answers jsonb not null default '{}'::jsonb;

create index if not exists idx_tasks_streak_critical
  on public.tasks(user_id, is_active, is_streak_critical);

create index if not exists idx_task_occurrences_streak_critical
  on public.task_occurrences(user_id, task_date, is_streak_critical_snapshot);

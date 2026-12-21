-- CHANGE MYSELF – 90 DAYS
-- Migration 0002: Safe ownership checks & optional Supabase Cron setup for Web Push dispatch.

-- Enforce that task_completion_logs cannot be altered after creation (immutable audit trail)
-- Users may still cascade-delete their entire account via auth.users deletion.
create or replace function public.prevent_completion_log_tamper()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Task completion logs are immutable audit records.';
end;
$$;

drop trigger if exists trg_completion_logs_immutable on public.task_completion_logs;
create trigger trg_completion_logs_immutable
  before update on public.task_completion_logs
  for each row execute function public.prevent_completion_log_tamper();

-- Cross-table ownership integrity guard for tasks -> category_id / challenge_id
create or replace function public.verify_task_references()
returns trigger
language plpgsql
as $$
begin
  if new.category_id is not null and not exists (
    select 1 from public.task_categories c where c.id = new.category_id and c.user_id = new.user_id
  ) then
    raise exception 'Invalid category_id for user';
  end if;

  if new.challenge_id is not null and not exists (
    select 1 from public.challenges ch where ch.id = new.challenge_id and ch.user_id = new.user_id
  ) then
    raise exception 'Invalid challenge_id for user';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_tasks_verify_refs on public.tasks;
create trigger trg_tasks_verify_refs
  before insert or update on public.tasks
  for each row execute function public.verify_task_references();

-- Cross-table ownership integrity guard for finance_transactions
create or replace function public.verify_finance_tx_references()
returns trigger
language plpgsql
as $$
begin
  if new.category_id is not null and not exists (
    select 1 from public.finance_categories c where c.id = new.category_id and c.user_id = new.user_id
  ) then
    raise exception 'Invalid finance category_id for user';
  end if;

  if new.account_id is not null and not exists (
    select 1 from public.finance_accounts a where a.id = new.account_id and a.user_id = new.user_id
  ) then
    raise exception 'Invalid finance account_id for user';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_finance_tx_verify_refs on public.finance_transactions;
create trigger trg_finance_tx_verify_refs
  before insert or update on public.finance_transactions
  for each row execute function public.verify_finance_tx_references();

-- ============================================================================
-- Optional: Scheduled Web Push Delivery via pg_cron + pg_net
-- Run in Supabase SQL Editor after deploying your Next.js app and setting
-- CRON_SECRET and APP_URL. Uncomment to activate.
-- ============================================================================
/*
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'dispatch-due-notifications',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://YOUR-DOMAIN.vercel.app/api/notifications/dispatch',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer YOUR_CRON_SECRET'
    ),
    body := '{}'::jsonb
  );
  $$
);
*/

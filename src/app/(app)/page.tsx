import { getAuthContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  getChallengeDayInfo,
  getCurrentTimeHHMMInTimezone,
  getGreetingInTimezone,
  getMonthDateRange,
  getMonthKey,
} from "@/lib/date";
import { computeDailyMetrics, ensureOccurrencesForDate } from "@/services/occurrences";
import { HomeDashboard } from "@/components/dashboard/home-dashboard";
import type { TaskCategory, TaskOccurrence } from "@/types/database";

export default async function HomePage() {
  const ctx = await getAuthContext();
  const supabase = await createClient();
  const duration = ctx.activeChallenge?.duration_days ?? 90;
  const startDate = ctx.activeChallenge?.start_date ?? ctx.todayStr;
  const dayInfo = getChallengeDayInfo(startDate, duration, ctx.todayStr);
  const monthKey = getMonthKey(ctx.todayStr, ctx.profile.timezone);
  const monthRange = getMonthDateRange(monthKey);

  const [occurrences, categoriesRes, learningRes, focusRes, dsaRes, financeRes, budgetRes] =
    await Promise.all([
      ensureOccurrencesForDate(
        supabase,
        ctx.userId,
        ctx.todayStr,
        ctx.activeChallenge?.id ?? null,
        ctx.profile.timezone
      ),
      supabase
        .from("task_categories")
        .select("*")
        .eq("user_id", ctx.userId)
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("learning_logs")
        .select("duration_minutes,track_code")
        .eq("user_id", ctx.userId)
        .eq("log_date", ctx.todayStr),
      supabase
        .from("focus_sessions")
        .select("accumulated_seconds,session_type")
        .eq("user_id", ctx.userId)
        .eq("session_date", ctx.todayStr)
        .eq("status", "completed"),
      supabase
        .from("dsa_problems")
        .select("id", { count: "exact", head: true })
        .eq("user_id", ctx.userId)
        .eq("solved_date", ctx.todayStr)
        .eq("status", "solved"),
      supabase
        .from("finance_transactions")
        .select("type,amount")
        .eq("user_id", ctx.userId)
        .gte("transaction_date", monthRange.start)
        .lte("transaction_date", monthRange.end),
      supabase
        .from("finance_budgets")
        .select("budget_amount")
        .eq("user_id", ctx.userId)
        .eq("month_key", monthKey)
        .is("category_id", null)
        .maybeSingle(),
    ]);

  const metrics = computeDailyMetrics(occurrences as TaskOccurrence[]);

  const logStudyMins = (learningRes.data ?? [])
    .filter((l) => l.track_code !== "S5")
    .reduce((sum, l) => sum + Number(l.duration_minutes ?? 0), 0);
  const focusStudyMins = (focusRes.data ?? [])
    .filter((s) => s.session_type !== "meditation" && s.session_type !== "exercise")
    .reduce((sum, s) => sum + Math.round(Number(s.accumulated_seconds ?? 0) / 60), 0);
  const studyMinutesToday = logStudyMins + focusStudyMins;

  const dailyStudyTarget =
    ctx.profile.daily_fullstack_minutes +
    ctx.profile.daily_tech_minutes +
    ctx.profile.daily_dsa_concept_minutes +
    ctx.profile.daily_dsa_practice_minutes;

  const monthExpense = (financeRes.data ?? [])
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + Number(t.amount ?? 0), 0);
  const monthIncome = (financeRes.data ?? [])
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + Number(t.amount ?? 0), 0);
  const monthlyBudget = Number(
    budgetRes.data?.budget_amount ?? ctx.profile.default_monthly_budget ?? 0
  );

  return (
    <HomeDashboard
      greeting={getGreetingInTimezone(ctx.profile.timezone)}
      userName={ctx.profile.full_name || "Friend"}
      todayStr={ctx.todayStr}
      nowHHMM={getCurrentTimeHHMMInTimezone(ctx.profile.timezone)}
      challengeName={ctx.activeChallenge?.name ?? "CHANGE MYSELF – 90 DAYS"}
      dayInfo={dayInfo}
      durationDays={duration}
      occurrences={occurrences as TaskOccurrence[]}
      categories={(categoriesRes.data ?? []) as TaskCategory[]}
      metrics={metrics}
      studyMinutesToday={studyMinutesToday}
      dailyStudyTarget={dailyStudyTarget}
      dsaSolvedToday={dsaRes.count ?? 0}
      monthLabel={monthRange.label}
      monthExpense={monthExpense}
      monthIncome={monthIncome}
      monthlyBudget={monthlyBudget}
      currency={ctx.profile.currency}
      currencySymbol={ctx.profile.currency_symbol}
    />
  );
}

import { getAuthContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getWeekDateRange } from "@/lib/date";
import { DEFAULT_JOURNAL_QUESTIONS } from "@/lib/defaults";
import { getProgressAnalytics } from "@/services/analytics";
import { JournalWorkspace } from "@/components/journal/journal-workspace";
import type { DailyReview, JournalEntry, JournalQuestion } from "@/types/database";

export default async function JournalPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; tab?: string }>;
}) {
  const params = await searchParams;
  const ctx = await getAuthContext();
  const supabase = await createClient();

  const selectedDate =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : ctx.todayStr;
  const initialTab =
    params.tab && ["daily", "weekly", "history"].includes(params.tab) ? params.tab : "daily";
  const weekRange = getWeekDateRange(ctx.todayStr);

  const [entryRes, historyRes, weeklyReviewRes, analytics7] = await Promise.all([
    supabase
      .from("journal_entries")
      .select("*")
      .eq("user_id", ctx.userId)
      .eq("entry_date", selectedDate)
      .maybeSingle(),
    supabase
      .from("journal_entries")
      .select("*")
      .eq("user_id", ctx.userId)
      .order("entry_date", { ascending: false })
      .limit(30),
    supabase
      .from("daily_reviews")
      .select("*")
      .eq("user_id", ctx.userId)
      .eq("review_type", "weekly")
      .eq("period_start", weekRange.start)
      .maybeSingle(),
    getProgressAnalytics(
      supabase,
      ctx.userId,
      ctx.profile,
      ctx.todayStr,
      7,
      ctx.activeChallenge?.start_date ?? null
    ),
  ]);

  const weeklyTotals = analytics7.heatmap.reduce(
    (acc, d) => ({
      totalTasks: acc.totalTasks + d.totalTasks,
      completedTasks: acc.completedTasks + d.completedTasks,
      missedTasks: acc.missedTasks + d.missedTasks,
      learningMinutes: acc.learningMinutes + d.learningMinutes,
      dsaSolved: acc.dsaSolved + d.dsaSolved,
      meditationMinutes: acc.meditationMinutes + d.meditationMinutes,
      exerciseMinutes: acc.exerciseMinutes + d.exerciseMinutes,
    }),
    {
      totalTasks: 0,
      completedTasks: 0,
      missedTasks: 0,
      learningMinutes: 0,
      dsaSolved: 0,
      meditationMinutes: 0,
      exerciseMinutes: 0,
    }
  );

  const userQuestions: JournalQuestion[] =
    Array.isArray(ctx.profile.custom_journal_questions) &&
    ctx.profile.custom_journal_questions.length > 0
      ? ctx.profile.custom_journal_questions
      : DEFAULT_JOURNAL_QUESTIONS;

  return (
    <JournalWorkspace
      key={`${selectedDate}-${(entryRes.data as JournalEntry | null)?.updated_at ?? "none"}`}
      initialTab={initialTab}
      selectedDate={selectedDate}
      todayStr={ctx.todayStr}
      weekRange={weekRange}
      questions={userQuestions}
      initialEntry={(entryRes.data as JournalEntry | null) ?? null}
      history={(historyRes.data ?? []) as JournalEntry[]}
      initialWeeklyReview={(weeklyReviewRes.data as DailyReview | null) ?? null}
      weeklyTotals={weeklyTotals}
      habitBreakdown={analytics7.habitBreakdown}
      journalHighlights={analytics7.journalHighlights}
      weeklyConsistency={analytics7.habitConsistencyRate}
    />
  );
}

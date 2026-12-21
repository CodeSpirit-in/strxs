import { getAuthContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getCurrentTimeHHMMInTimezone } from "@/lib/date";
import { ensureOccurrencesForDate } from "@/services/occurrences";
import { RoutineWorkspace } from "@/components/routine/routine-workspace";
import type { Task, TaskCategory, TaskCompletionLog, TaskOccurrence } from "@/types/database";

export default async function RoutinePage({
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
    params.tab && ["timeline", "tasks", "discipline", "history"].includes(params.tab)
      ? params.tab
      : "timeline";

  const [occurrences, tasksRes, categoriesRes, logsRes] = await Promise.all([
    ensureOccurrencesForDate(
      supabase,
      ctx.userId,
      selectedDate,
      ctx.activeChallenge?.id ?? null,
      ctx.profile.timezone
    ),
    supabase
      .from("tasks")
      .select("*")
      .eq("user_id", ctx.userId)
      .eq("is_active", true)
      .order("start_time", { ascending: true, nullsFirst: false })
      .order("sort_order", { ascending: true }),
    supabase
      .from("task_categories")
      .select("*")
      .eq("user_id", ctx.userId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("task_completion_logs")
      .select("*")
      .eq("user_id", ctx.userId)
      .eq("task_date", selectedDate)
      .order("changed_at", { ascending: false })
      .limit(50),
  ]);

  return (
    <RoutineWorkspace
      initialTab={initialTab}
      selectedDate={selectedDate}
      todayStr={ctx.todayStr}
      nowHHMM={getCurrentTimeHHMMInTimezone(ctx.profile.timezone)}
      profile={ctx.profile}
      occurrences={occurrences as TaskOccurrence[]}
      tasks={(tasksRes.data ?? []) as Task[]}
      categories={(categoriesRes.data ?? []) as TaskCategory[]}
      completionLogs={(logsRes.data ?? []) as TaskCompletionLog[]}
    />
  );
}

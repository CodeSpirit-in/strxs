import type { SupabaseClient } from "@supabase/supabase-js";
import { getDayOfWeekInTimezone, getTodayInTimezone } from "@/lib/date";
import type { Task, TaskCategory, TaskOccurrence } from "@/types/database";

export function isTaskScheduledForDate(task: Task, dateStr: string, timezone: string): boolean {
  if (!task.is_active || task.is_paused) return false;
  if (task.retired_at) {
    const retiredDate = task.retired_at.slice(0, 10);
    if (dateStr > retiredDate) return false;
  }
  if (task.effective_from && dateStr < task.effective_from) return false;
  if (task.effective_until && dateStr > task.effective_until) return false;

  if (task.recurrence_type === "once") {
    return task.once_date === dateStr;
  }

  const dow = getDayOfWeekInTimezone(dateStr, timezone); // 0=Sun..6=Sat
  switch (task.recurrence_type) {
    case "daily":
      return true;
    case "weekdays":
      return dow >= 1 && dow <= 5;
    case "weekends":
      return dow === 0 || dow === 6;
    case "weekly":
    case "custom":
      return Array.isArray(task.recurrence_days) && task.recurrence_days.includes(dow);
    default:
      return true;
  }
}

/**
 * Ensures daily task_occurrences exist for a user & date without ever overwriting history.
 * Only creates missing occurrences for dates >= task.effective_from (and never back-creates past history
 * for brand-new future tasks).
 */
export async function ensureOccurrencesForDate(
  supabase: SupabaseClient,
  userId: string,
  dateStr: string,
  challengeId: string | null,
  timezone: string
): Promise<TaskOccurrence[]> {
  const todayStr = getTodayInTimezone(timezone);

  const [{ data: existingRows }, { data: tasks }, { data: categories }] = await Promise.all([
    supabase
      .from("task_occurrences")
      .select("*")
      .eq("user_id", userId)
      .eq("task_date", dateStr)
      .order("scheduled_start_time", { ascending: true, nullsFirst: false })
      .order("sort_order", { ascending: true }),
    supabase
      .from("tasks")
      .select("*")
      .eq("user_id", userId)
      .eq("is_active", true)
      .eq("is_paused", false)
      .lte("effective_from", dateStr),
    supabase.from("task_categories").select("*").eq("user_id", userId),
  ]);

  const existing = (existingRows ?? []) as TaskOccurrence[];
  const existingTaskIds = new Set(existing.map((o) => o.task_id).filter(Boolean));
  const categoryMap = new Map<string, TaskCategory>(
    ((categories ?? []) as TaskCategory[]).map((c) => [c.id, c])
  );

  // Only auto-generate occurrences for today or future dates (or past dates already >= effective_from).
  const candidateTasks = ((tasks ?? []) as Task[]).filter(
    (t) =>
      !existingTaskIds.has(t.id) &&
      (dateStr >= todayStr || t.effective_from <= dateStr) &&
      isTaskScheduledForDate(t, dateStr, timezone)
  );

  if (candidateTasks.length > 0) {
    const inserts = candidateTasks.map((task) => {
      const cat = task.category_id ? categoryMap.get(task.category_id) : undefined;
      return {
        user_id: userId,
        challenge_id: task.challenge_id ?? challengeId,
        task_id: task.id,
        category_id: task.category_id,
        task_date: dateStr,
        title_snapshot: task.title,
        description_snapshot: task.description,
        category_code_snapshot: cat?.code ?? task.task_code ?? null,
        category_group_snapshot: cat?.group_type ?? "custom",
        priority_snapshot: task.priority,
        scheduled_start_time: task.start_time,
        scheduled_end_time: task.end_time,
        target_duration_minutes: task.target_duration_minutes,
        is_private: task.is_private || Boolean(cat?.is_private),
        is_streak_critical_snapshot: Boolean(task.is_streak_critical),
        status: "upcoming" as const,
        metadata: task.metadata ?? {},
        sort_order: task.sort_order,
      };
    });

    await supabase
      .from("task_occurrences")
      .upsert(inserts, { onConflict: "task_id,task_date", ignoreDuplicates: true });

    const { data: refreshed } = await supabase
      .from("task_occurrences")
      .select("*")
      .eq("user_id", userId)
      .eq("task_date", dateStr)
      .order("scheduled_start_time", { ascending: true, nullsFirst: false })
      .order("sort_order", { ascending: true });

    return (refreshed ?? []) as TaskOccurrence[];
  }

  return existing;
}

export function computeDailyMetrics(occurrences: TaskOccurrence[]) {
  const total = occurrences.length;
  const completed = occurrences.filter((o) => o.status === "completed").length;
  const inProgress = occurrences.filter((o) => o.status === "in_progress").length;
  const missed = occurrences.filter((o) => o.status === "missed").length;
  const skipped = occurrences.filter((o) => o.status === "skipped").length;
  const upcoming = occurrences.filter((o) => o.status === "upcoming").length;

  const disciplineOccs = occurrences.filter(
    (o) => o.category_group_snapshot === "discipline" || o.category_group_snapshot === "personal"
  );
  const learningOccs = occurrences.filter((o) => o.category_group_snapshot === "learning");
  const fitnessOccs = occurrences.filter((o) => o.category_group_snapshot === "fitness");
  const meditationOccs = occurrences.filter((o) => o.category_group_snapshot === "meditation");

  const pct = (arr: TaskOccurrence[]) =>
    arr.length === 0
      ? 0
      : Math.round((arr.filter((o) => o.status === "completed").length / arr.length) * 100);

  return {
    total,
    completed,
    inProgress,
    missed,
    skipped,
    upcoming,
    completionRate: total === 0 ? 0 : Math.round((completed / total) * 100),
    disciplineRate: pct(disciplineOccs),
    learningRate: pct(learningOccs),
    fitnessRate: pct(fitnessOccs),
    meditationRate: pct(meditationOccs),
  };
}

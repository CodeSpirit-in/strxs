import { getAuthContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ensureOccurrencesForDate } from "@/services/occurrences";
import { LearningWorkspace } from "@/components/learning/learning-workspace";
import type {
  DsaProblem,
  FocusSession,
  LearningLog,
  TaskCategory,
  TaskOccurrence,
} from "@/types/database";

export default async function LearningPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const ctx = await getAuthContext();
  const supabase = await createClient();

  const initialTab =
    params.tab && ["overview", "timer", "logs", "dsa", "meditation"].includes(params.tab)
      ? params.tab
      : "overview";

  const [occurrences, logsRes, dsaRes, sessionsRes, activeSessionRes, categoriesRes] =
    await Promise.all([
      ensureOccurrencesForDate(
        supabase,
        ctx.userId,
        ctx.todayStr,
        ctx.activeChallenge?.id ?? null,
        ctx.profile.timezone
      ),
      supabase
        .from("learning_logs")
        .select("*")
        .eq("user_id", ctx.userId)
        .order("log_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(80),
      supabase
        .from("dsa_problems")
        .select("*")
        .eq("user_id", ctx.userId)
        .order("solved_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("focus_sessions")
        .select("*")
        .eq("user_id", ctx.userId)
        .eq("status", "completed")
        .order("ended_at", { ascending: false })
        .limit(40),
      supabase
        .from("focus_sessions")
        .select("*")
        .eq("user_id", ctx.userId)
        .in("status", ["running", "paused"])
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("task_categories")
        .select("*")
        .eq("user_id", ctx.userId)
        .eq("is_active", true)
        .in("group_type", ["learning", "meditation"])
        .order("sort_order", { ascending: true }),
    ]);

  return (
    <LearningWorkspace
      initialTab={initialTab}
      todayStr={ctx.todayStr}
      profile={ctx.profile}
      todayOccurrences={occurrences as TaskOccurrence[]}
      learningLogs={(logsRes.data ?? []) as LearningLog[]}
      dsaProblems={(dsaRes.data ?? []) as DsaProblem[]}
      recentSessions={(sessionsRes.data ?? []) as FocusSession[]}
      activeSession={(activeSessionRes.data as FocusSession | null) ?? null}
      learningCategories={(categoriesRes.data ?? []) as TaskCategory[]}
    />
  );
}

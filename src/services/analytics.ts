import type { SupabaseClient } from "@supabase/supabase-js";
import { addDaysToDateStr, getMonthDateRange, getMonthKey } from "@/lib/date";
import type {
  DsaProblem,
  FinanceTransaction,
  FocusSession,
  JournalEntry,
  LearningLog,
  Profile,
  StreakBreakAction,
  StreakRuleMode,
  TaskOccurrence,
} from "@/types/database";

export interface DailyHeatmapPoint {
  date: string;
  totalTasks: number;
  completedTasks: number;
  missedTasks: number;
  completionRate: number;
  dayCompleted: boolean;
  streakPassed: boolean;
  streakBreakReasons: string[];
  criticalTotal: number;
  criticalCompleted: number;
  learningMinutes: number;
  dsaSolved: number;
  meditationMinutes: number;
  exerciseMinutes: number;
  sleepMet: boolean | null;
}

export interface StreakBreakCause {
  taskTitle: string;
  categoryCode: string;
  breakCount: number;
  missedDates: string[];
}

export interface ProgressAnalyticsResult {
  rangeDays: number;
  startDate: string;
  endDate: string;
  heatmap: DailyHeatmapPoint[];
  taskCompletionRate: number;
  daysCompletedCount: number;
  habitConsistencyRate: number;
  learningTargetAchievementRate: number;
  totalLearningHours: number;
  totalDsaSolved: number;
  totalMeditationMinutes: number;
  exerciseConsistencyRate: number;
  sleepConsistencyRate: number;
  totalMissedTasks: number;
  bestStreak: number;
  currentStreak: number;
  streakRuleMode: StreakRuleMode;
  streakThresholdPercent: number;
  streakBreakAction: StreakBreakAction;
  totalStreakBreaks: number;
  streakBreakCauses: StreakBreakCause[];
  lastStreakBreak: { date: string; reasons: string[] } | null;
  criticalTasksToday: Array<{
    occurrenceId: string;
    title: string;
    categoryCode: string;
    status: TaskOccurrence["status"];
  }>;
  habitBreakdown: Array<{ name: string; code: string; rate: number; completed: number; total: number }>;
  weeklyTrend: Array<{ label: string; completionRate: number; learningHours: number; dsaSolved: number }>;
  financeSummary: {
    monthLabel: string;
    totalSpent: number;
    totalIncome: number;
    budget: number;
    topCategories: Array<{ name: string; amount: number }>;
  };
  journalHighlights: Array<{ entry_date: string; achieved: string; learned: string; mood_rating: number | null }>;
}

export async function getProgressAnalytics(
  supabase: SupabaseClient,
  userId: string,
  profile: Profile,
  todayStr: string,
  rangeDays: 7 | 30 | 90,
  challengeStartDate?: string | null
): Promise<ProgressAnalyticsResult> {
  const startDate = addDaysToDateStr(todayStr, -(rangeDays - 1));
  const monthKey = getMonthKey(todayStr, profile.timezone);
  const monthRange = getMonthDateRange(monthKey);

  const streakRuleMode: StreakRuleMode = profile.streak_rule_mode ?? "completion_percent";
  const streakThresholdPercent = profile.streak_threshold_percent ?? 80;
  const streakBreakAction: StreakBreakAction = profile.streak_break_action ?? "notify";

  const [
    { data: occurrences },
    { data: learningLogs },
    { data: focusSessions },
    { data: dsaProblems },
    { data: transactions },
    { data: financeCats },
    { data: overallBudget },
    { data: journals },
    { data: activeCriticalTasks },
  ] = await Promise.all([
    supabase
      .from("task_occurrences")
      .select("*")
      .eq("user_id", userId)
      .gte("task_date", startDate)
      .lte("task_date", todayStr),
    supabase
      .from("learning_logs")
      .select("*")
      .eq("user_id", userId)
      .gte("log_date", startDate)
      .lte("log_date", todayStr),
    supabase
      .from("focus_sessions")
      .select("*")
      .eq("user_id", userId)
      .eq("status", "completed")
      .gte("session_date", startDate)
      .lte("session_date", todayStr),
    supabase
      .from("dsa_problems")
      .select("*")
      .eq("user_id", userId)
      .gte("solved_date", startDate)
      .lte("solved_date", todayStr),
    supabase
      .from("finance_transactions")
      .select("*")
      .eq("user_id", userId)
      .gte("transaction_date", monthRange.start)
      .lte("transaction_date", monthRange.end),
    supabase.from("finance_categories").select("id,name").eq("user_id", userId),
    supabase
      .from("finance_budgets")
      .select("budget_amount")
      .eq("user_id", userId)
      .eq("month_key", monthKey)
      .is("category_id", null)
      .maybeSingle(),
    supabase
      .from("journal_entries")
      .select("entry_date,achieved,learned,mood_rating")
      .eq("user_id", userId)
      .gte("entry_date", startDate)
      .lte("entry_date", todayStr)
      .order("entry_date", { ascending: false })
      .limit(10),
    supabase
      .from("tasks")
      .select("id")
      .eq("user_id", userId)
      .eq("is_active", true)
      .eq("is_streak_critical", true),
  ]);

  const activeCriticalIds = new Set<string>((activeCriticalTasks ?? []).map((t) => t.id as string));

  const occs = (occurrences ?? []) as TaskOccurrence[];
  const logs = (learningLogs ?? []) as LearningLog[];
  const sessions = (focusSessions ?? []) as FocusSession[];
  const dsas = (dsaProblems ?? []) as DsaProblem[];
  const txs = (transactions ?? []) as FinanceTransaction[];

  const occByDate = new Map<string, TaskOccurrence[]>();
  for (const o of occs) {
    const arr = occByDate.get(o.task_date) ?? [];
    arr.push(o);
    occByDate.set(o.task_date, arr);
  }

  const learningByDate = new Map<string, number>();
  const meditationByDate = new Map<string, number>();
  for (const l of logs) {
    if (l.track_code === "S5") {
      meditationByDate.set(l.log_date, (meditationByDate.get(l.log_date) ?? 0) + l.duration_minutes);
    } else {
      learningByDate.set(l.log_date, (learningByDate.get(l.log_date) ?? 0) + l.duration_minutes);
    }
  }
  for (const s of sessions) {
    const mins = Math.round(s.accumulated_seconds / 60);
    if (s.session_type === "meditation") {
      meditationByDate.set(s.session_date, (meditationByDate.get(s.session_date) ?? 0) + mins);
    } else if (s.session_type === "study" || s.session_type === "dsa" || s.session_type === "focus") {
      learningByDate.set(s.session_date, (learningByDate.get(s.session_date) ?? 0) + mins);
    }
  }

  const dsaSolvedByDate = new Map<string, number>();
  for (const p of dsas) {
    if (p.status === "solved") {
      dsaSolvedByDate.set(p.solved_date, (dsaSolvedByDate.get(p.solved_date) ?? 0) + 1);
    }
  }

  const dailyLearningTarget =
    profile.daily_fullstack_minutes +
    profile.daily_tech_minutes +
    profile.daily_dsa_concept_minutes +
    profile.daily_dsa_practice_minutes;

  const heatmap: DailyHeatmapPoint[] = [];
  let daysWithTasks = 0;
  let daysCompletedCount = 0;
  let learningTargetHitDays = 0;
  let exerciseDaysTotal = 0;
  let exerciseDaysDone = 0;
  let sleepDaysTotal = 0;
  let sleepDaysDone = 0;
  let totalTasksSum = 0;
  let completedTasksSum = 0;
  let totalMissedTasks = 0;
  let totalLearningMinutes = 0;
  let totalMeditationMinutes = 0;
  let totalDsaSolved = 0;

  let bestStreak = 0;
  let runningStreak = 0;
  let totalStreakBreaks = 0;
  let lastStreakBreak: { date: string; reasons: string[] } | null = null;
  const breakCauseMap = new Map<string, StreakBreakCause>();

  const categoryAgg = new Map<string, { name: string; code: string; completed: number; total: number }>();

  for (let i = 0; i < rangeDays; i++) {
    const d = addDaysToDateStr(startDate, i);
    const dayOccs = occByDate.get(d) ?? [];
    const totalTasks = dayOccs.length;
    const completedTasks = dayOccs.filter((o) => o.status === "completed").length;
    const missedTasks = dayOccs.filter((o) => o.status === "missed").length;
    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    // Evaluate critical tasks for this day using snapshot flag (or current active flag if unset)
    const criticalOccs = dayOccs.filter(
      (o) => o.is_streak_critical_snapshot || (d === todayStr && o.task_id && activeCriticalIds.has(o.task_id))
    );
    const criticalMissed = criticalOccs.filter((o) => o.status !== "completed");
    const criticalCompleted = criticalOccs.length - criticalMissed.length;

    const percentMet = totalTasks > 0 && completionRate >= streakThresholdPercent;
    const criticalMet = criticalOccs.length === 0 ? true : criticalMissed.length === 0;

    let streakPassed = false;
    const streakBreakReasons: string[] = [];

    if (totalTasks > 0) {
      if (streakRuleMode === "completion_percent") {
        streakPassed = percentMet;
        if (!percentMet) {
          streakBreakReasons.push(`Completion ${completionRate}% below ${streakThresholdPercent}% goal`);
        }
      } else if (streakRuleMode === "critical_tasks") {
        streakPassed = criticalOccs.length > 0 ? criticalMet : percentMet;
        if (criticalMissed.length > 0) {
          for (const cm of criticalMissed) streakBreakReasons.push(`Missed critical: ${cm.title_snapshot}`);
        } else if (criticalOccs.length === 0 && !percentMet) {
          streakBreakReasons.push(`Completion ${completionRate}% below ${streakThresholdPercent}%`);
        }
      } else {
        // both
        streakPassed = percentMet && criticalMet;
        if (!percentMet) {
          streakBreakReasons.push(`Completion ${completionRate}% below ${streakThresholdPercent}% goal`);
        }
        for (const cm of criticalMissed) {
          streakBreakReasons.push(`Missed critical: ${cm.title_snapshot}`);
        }
      }
    }

    const dayCompleted = totalTasks > 0 && streakPassed;

    if (totalTasks > 0) {
      daysWithTasks++;
      totalTasksSum += totalTasks;
      completedTasksSum += completedTasks;
      totalMissedTasks += missedTasks;
    }

    const isPastDay = d < todayStr;
    if (dayCompleted) {
      daysCompletedCount++;
      runningStreak++;
      if (runningStreak > bestStreak) bestStreak = runningStreak;
    } else if (isPastDay && totalTasks > 0 && (!challengeStartDate || d >= challengeStartDate)) {
      if (runningStreak > 0) totalStreakBreaks++;
      runningStreak = 0;
      lastStreakBreak = { date: d, reasons: streakBreakReasons };

      // Record exact task root causes (critical missed first, otherwise all incomplete tasks)
      const rootCulprits =
        criticalMissed.length > 0
          ? criticalMissed
          : dayOccs.filter((o) => o.status !== "completed" && o.status !== "skipped");

      for (const culprit of rootCulprits) {
        const key = `${culprit.category_code_snapshot ?? "TASK"}::${culprit.title_snapshot}`;
        const existing = breakCauseMap.get(key) ?? {
          taskTitle: culprit.title_snapshot,
          categoryCode: culprit.category_code_snapshot ?? "TASK",
          breakCount: 0,
          missedDates: [],
        };
        existing.breakCount += 1;
        if (existing.missedDates.length < 5) existing.missedDates.push(d);
        breakCauseMap.set(key, existing);
      }
    }

    for (const o of dayOccs) {
      const code = o.category_code_snapshot || "OTHER";
      const existing = categoryAgg.get(code) ?? { name: code, code, completed: 0, total: 0 };
      existing.total++;
      if (o.status === "completed") existing.completed++;
      categoryAgg.set(code, existing);

      if (
        o.category_group_snapshot === "fitness" &&
        o.title_snapshot.toLowerCase().includes("exercise")
      ) {
        exerciseDaysTotal++;
        if (o.status === "completed") exerciseDaysDone++;
      }
      if (o.category_code_snapshot === "P2" || o.title_snapshot.toLowerCase().includes("sleep")) {
        sleepDaysTotal++;
        if (o.status === "completed") sleepDaysDone++;
      }
    }

    const lMins = learningByDate.get(d) ?? 0;
    const mMins = meditationByDate.get(d) ?? 0;
    const dSolved = dsaSolvedByDate.get(d) ?? 0;
    const exMins = dayOccs
      .filter((o) => o.category_group_snapshot === "fitness" && o.status === "completed")
      .reduce((acc, o) => acc + (o.actual_duration_minutes ?? o.target_duration_minutes), 0);
    const sleepOcc = dayOccs.find((o) => o.category_code_snapshot === "P2");

    totalLearningMinutes += lMins;
    totalMeditationMinutes += mMins;
    totalDsaSolved += dSolved;
    if (dailyLearningTarget > 0 && lMins >= dailyLearningTarget) learningTargetHitDays++;

    heatmap.push({
      date: d,
      totalTasks,
      completedTasks,
      missedTasks,
      completionRate,
      dayCompleted,
      streakPassed,
      streakBreakReasons,
      criticalTotal: criticalOccs.length,
      criticalCompleted,
      learningMinutes: lMins,
      dsaSolved: dSolved,
      meditationMinutes: mMins,
      exerciseMinutes: exMins,
      sleepMet: sleepOcc ? sleepOcc.status === "completed" : null,
    });
  }

  const todayOccs = occByDate.get(todayStr) ?? [];
  const criticalTasksToday = todayOccs
    .filter((o) => o.is_streak_critical_snapshot || (o.task_id && activeCriticalIds.has(o.task_id)))
    .map((o) => ({
      occurrenceId: o.id,
      title: o.title_snapshot,
      categoryCode: o.category_code_snapshot ?? "TASK",
      status: o.status,
    }));

  const streakBreakCauses = Array.from(breakCauseMap.values()).sort(
    (a, b) => b.breakCount - a.breakCount
  );

  // Group into weekly buckets for chart
  const bucketSize = rangeDays === 7 ? 1 : 7;
  const weeklyTrend: Array<{ label: string; completionRate: number; learningHours: number; dsaSolved: number }> = [];
  for (let i = 0; i < heatmap.length; i += bucketSize) {
    const slice = heatmap.slice(i, i + bucketSize);
    const tTotal = slice.reduce((a, b) => a + b.totalTasks, 0);
    const tDone = slice.reduce((a, b) => a + b.completedTasks, 0);
    const lMins = slice.reduce((a, b) => a + b.learningMinutes, 0);
    const dSolved = slice.reduce((a, b) => a + b.dsaSolved, 0);
    const label = slice[0].date.slice(5);
    weeklyTrend.push({
      label,
      completionRate: tTotal > 0 ? Math.round((tDone / tTotal) * 100) : 0,
      learningHours: Math.round((lMins / 60) * 10) / 10,
      dsaSolved: dSolved,
    });
  }

  const catNameMap = new Map<string, string>((financeCats ?? []).map((c) => [c.id, c.name]));
  const totalSpent = txs.filter((t) => t.type === "expense").reduce((a, t) => a + Number(t.amount), 0);
  const totalIncome = txs.filter((t) => t.type === "income").reduce((a, t) => a + Number(t.amount), 0);
  const spentByCat = new Map<string, number>();
  for (const t of txs) {
    if (t.type !== "expense") continue;
    const catName = (t.category_id && catNameMap.get(t.category_id)) || "Uncategorized";
    spentByCat.set(catName, (spentByCat.get(catName) ?? 0) + Number(t.amount));
  }
  const topCategories = Array.from(spentByCat.entries())
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  const habitBreakdown = Array.from(categoryAgg.values())
    .map((h) => ({
      ...h,
      rate: h.total > 0 ? Math.round((h.completed / h.total) * 100) : 0,
    }))
    .sort((a, b) => b.rate - a.rate);

  const activeDaysForLearning = Math.max(1, daysWithTasks);

  return {
    rangeDays,
    startDate,
    endDate: todayStr,
    heatmap,
    taskCompletionRate: totalTasksSum > 0 ? Math.round((completedTasksSum / totalTasksSum) * 100) : 0,
    daysCompletedCount,
    habitConsistencyRate: daysWithTasks > 0 ? Math.round((daysCompletedCount / daysWithTasks) * 100) : 0,
    learningTargetAchievementRate:
      dailyLearningTarget > 0 ? Math.round((learningTargetHitDays / activeDaysForLearning) * 100) : 0,
    totalLearningHours: Math.round((totalLearningMinutes / 60) * 10) / 10,
    totalDsaSolved,
    totalMeditationMinutes,
    exerciseConsistencyRate: exerciseDaysTotal > 0 ? Math.round((exerciseDaysDone / exerciseDaysTotal) * 100) : 0,
    sleepConsistencyRate: sleepDaysTotal > 0 ? Math.round((sleepDaysDone / sleepDaysTotal) * 100) : 0,
    totalMissedTasks,
    bestStreak,
    currentStreak: runningStreak,
    streakRuleMode,
    streakThresholdPercent,
    streakBreakAction,
    totalStreakBreaks,
    streakBreakCauses,
    lastStreakBreak,
    criticalTasksToday,
    habitBreakdown,
    weeklyTrend,
    financeSummary: {
      monthLabel: monthRange.label,
      totalSpent,
      totalIncome,
      budget: Number(overallBudget?.budget_amount ?? profile.default_monthly_budget ?? 0),
      topCategories,
    },
    journalHighlights: (journals ?? []) as Pick<
      JournalEntry,
      "entry_date" | "achieved" | "learned" | "mood_rating"
    >[],
  };
}

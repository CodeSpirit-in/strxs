"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Dumbbell,
  Lock,
  NotebookPen,
  Plus,
  ShieldCheck,
  Timer,
  Wallet,
  Wind,
} from "lucide-react";
import { toast } from "sonner";
import { updateOccurrenceStatusAction } from "@/actions/tasks";
import { formatDateDisplay, formatTime12h, timeToMinutes } from "@/lib/date";
import { formatCurrency, formatMinutesCompact } from "@/lib/utils";
import type { TaskCategory, TaskOccurrence, TaskStatus } from "@/types/database";
import { PageTabsBar } from "@/components/shared/page-tabs";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { TaskFormDialog } from "@/components/routine/task-form-dialog";
import { OccurrenceActionDialog } from "@/components/routine/occurrence-action-dialog";

export function HomeDashboard({
  greeting,
  userName,
  todayStr,
  nowHHMM,
  challengeName,
  dayInfo,
  durationDays,
  occurrences,
  categories,
  metrics,
  studyMinutesToday,
  dailyStudyTarget,
  dsaSolvedToday,
  monthLabel,
  monthExpense,
  monthIncome,
  monthlyBudget,
  currency,
  currencySymbol,
}: {
  greeting: string;
  userName: string;
  todayStr: string;
  nowHHMM: string;
  challengeName: string;
  dayInfo: {
    currentDay: number;
    remainingDays: number;
    isNotStarted: boolean;
    isEnded: boolean;
    progressPercent: number;
  };
  durationDays: number;
  occurrences: TaskOccurrence[];
  categories: TaskCategory[];
  metrics: {
    total: number;
    completed: number;
    inProgress: number;
    missed: number;
    skipped: number;
    upcoming: number;
    completionRate: number;
    disciplineRate: number;
    learningRate: number;
    fitnessRate: number;
    meditationRate: number;
  };
  studyMinutesToday: number;
  dailyStudyTarget: number;
  dsaSolvedToday: number;
  monthLabel: string;
  monthExpense: number;
  monthIncome: number;
  monthlyBudget: number;
  currency: string;
  currencySymbol: string;
}) {
  const router = useRouter();
  const [, startRefresh] = useTransition();
  const [activeTab, setActiveTab] = useState("overview");
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [editingOcc, setEditingOcc] = useState<TaskOccurrence | null>(null);
  const [overrides, setOverrides] = useState<Record<string, Partial<TaskOccurrence>>>({});
  const reqSeqRef = useRef<Record<string, number>>({});

  // Merge server occurrences with instant client-side optimistic overrides
  const liveOccurrences = useMemo(
    () =>
      occurrences.map((o) => {
        const patch = overrides[o.id];
        return patch ? { ...o, ...patch } : o;
      }),
    [occurrences, overrides]
  );

  // Recalculate KPI metrics & progress bars instantaneously (0ms)
  const liveMetrics = useMemo(() => {
    if (Object.keys(overrides).length === 0) return metrics;
    const total = liveOccurrences.length;
    const completed = liveOccurrences.filter((o) => o.status === "completed").length;
    const inProgress = liveOccurrences.filter((o) => o.status === "in_progress").length;
    const missed = liveOccurrences.filter((o) => o.status === "missed").length;
    const skipped = liveOccurrences.filter((o) => o.status === "skipped").length;
    const upcoming = liveOccurrences.filter((o) => o.status === "upcoming").length;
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
      disciplineRate: pct(
        liveOccurrences.filter(
          (o) =>
            o.category_group_snapshot === "discipline" ||
            o.category_group_snapshot === "personal"
        )
      ),
      learningRate: pct(liveOccurrences.filter((o) => o.category_group_snapshot === "learning")),
      fitnessRate: pct(liveOccurrences.filter((o) => o.category_group_snapshot === "fitness")),
      meditationRate: pct(
        liveOccurrences.filter((o) => o.category_group_snapshot === "meditation")
      ),
    };
  }, [liveOccurrences, metrics, overrides]);

  const nowMins = timeToMinutes(nowHHMM) ?? 0;

  const pendingOccurrences = liveOccurrences.filter(
    (o) => o.status === "upcoming" || o.status === "in_progress"
  );
  const criticalPendingToday = liveOccurrences.filter(
    (o) => o.is_streak_critical_snapshot && o.status !== "completed"
  );
  const missedOrOverdue = liveOccurrences.filter((o) => {
    if (o.status === "missed") return true;
    if (o.status === "upcoming" && o.scheduled_end_time) {
      const endM = timeToMinutes(o.scheduled_end_time);
      return endM !== null && nowMins > endM;
    }
    return false;
  });

  // Determine current & next activity
  const currentActivity =
    pendingOccurrences.find((o) => o.status === "in_progress") ||
    pendingOccurrences.find((o) => {
      const s = timeToMinutes(o.scheduled_start_time);
      const e = timeToMinutes(o.scheduled_end_time);
      return s !== null && e !== null && nowMins >= s && nowMins <= e;
    }) ||
    pendingOccurrences.find((o) => {
      const s = timeToMinutes(o.scheduled_start_time);
      return s !== null && s >= nowMins;
    }) ||
    pendingOccurrences[0] ||
    null;

  const nextActivity = currentActivity
    ? pendingOccurrences.find((o) => o.id !== currentActivity.id) ?? null
    : null;

  const remainingStudyMins = Math.max(0, dailyStudyTarget - studyMinutesToday);
  const budgetPct = monthlyBudget > 0 ? Math.min(100, Math.round((monthExpense / monthlyBudget) * 100)) : 0;
  const isOverBudget = monthlyBudget > 0 && monthExpense > monthlyBudget;

  function applyOptimisticPatch(id: string, patch: Partial<TaskOccurrence>) {
    setOverrides((prev) => ({ ...prev, [id]: { ...(prev[id] ?? {}), ...patch } }));
  }

  function clearOverrideIfLatest(id: string, seq: number) {
    if (reqSeqRef.current[id] !== seq) return;
    setOverrides((prev) => {
      if (!(id in prev)) return prev;
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  }

  async function setOccurrenceStatusInstant(occ: TaskOccurrence, nextStatus: TaskStatus) {
    const seq = (reqSeqRef.current[occ.id] ?? 0) + 1;
    reqSeqRef.current[occ.id] = seq;
    const prevPatch = overrides[occ.id];
    const previousStatus = occ.status;

    // 1. Instant 0ms UI flip (checkbox, strikethrough, KPIs, progress bars, streak watch)
    applyOptimisticPatch(occ.id, {
      status: nextStatus,
      completed_at: nextStatus === "completed" ? new Date().toISOString() : null,
    });

    if (nextStatus === "completed") {
      toast.success(`Completed "${occ.title_snapshot}"`, {
        duration: 3000,
        action: {
          label: "Undo",
          onClick: () => {
            void setOccurrenceStatusInstant({ ...occ, status: nextStatus }, previousStatus);
          },
        },
      });
    }

    // 2. Persist in background; rollback ONLY on error if this is still the latest click
    const res = await updateOccurrenceStatusAction({
      occurrence_id: occ.id,
      status: nextStatus,
      source: "manual",
    });

    if (!res.ok) {
      if (reqSeqRef.current[occ.id] === seq) {
        setOverrides((prev) => {
          const copy = { ...prev };
          if (prevPatch) copy[occ.id] = prevPatch;
          else delete copy[occ.id];
          return copy;
        });
        toast.error(res.error || "Could not sync task status. Reverted.");
      }
      return;
    }

    // 3. Revalidate server data silently; clear override once transition settles
    startRefresh(() => {
      router.refresh();
    });
    window.setTimeout(() => clearOverrideIfLatest(occ.id, seq), 2500);
  }

  function toggleQuickComplete(occ: TaskOccurrence) {
    const nextStatus: TaskStatus = occ.status === "completed" ? "upcoming" : "completed";
    void setOccurrenceStatusInstant(occ, nextStatus);
  }

  function renderTaskRow(occ: TaskOccurrence) {
    const endM = timeToMinutes(occ.scheduled_end_time);
    const isPastTime = occ.status === "upcoming" && endM !== null && nowMins > endM;
    return (
      <div
        key={occ.id}
        className={`flex items-start gap-3 rounded-xl border p-3 transition-colors ${
          occ.status === "completed"
            ? "border-[#DCEADF] bg-[#F4FAF5]"
            : occ.status === "missed" || isPastTime
              ? "border-[#f2e2bf] bg-[#FDFBF5]"
              : "border-[#E5EBE5] bg-white"
        }`}
      >
        <div className="pt-0.5">
          <Checkbox
            checked={occ.status === "completed"}
            onCheckedChange={() => toggleQuickComplete(occ)}
            aria-label={`Mark ${occ.title_snapshot} complete`}
          />
        </div>
        <button
          type="button"
          onClick={() => setEditingOcc(occ)}
          className="min-w-0 flex-1 text-left cursor-pointer"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`text-sm font-medium ${
                occ.status === "completed" ? "line-through text-[#6a7a6a]" : "text-[#202820]"
              }`}
            >
              {occ.title_snapshot}
            </span>
            {occ.is_private && <Lock className="h-3 w-3 text-[#788378]" />}
            {occ.category_code_snapshot && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                {occ.category_code_snapshot}
              </Badge>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#788378] tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {formatTime12h(occ.scheduled_start_time)}
              {occ.scheduled_end_time ? ` – ${formatTime12h(occ.scheduled_end_time)}` : ""}
            </span>
            {occ.target_duration_minutes > 0 && (
              <span>{formatMinutesCompact(occ.target_duration_minutes)}</span>
            )}
          </div>
        </button>
        <div className="shrink-0 flex flex-col items-end gap-1">
          {occ.status === "completed" ? (
            <Badge>Done</Badge>
          ) : occ.status === "missed" ? (
            <Badge variant="danger">Missed</Badge>
          ) : occ.status === "skipped" ? (
            <Badge variant="neutral">Skipped</Badge>
          ) : occ.status === "in_progress" ? (
            <Badge variant="solid">Active</Badge>
          ) : isPastTime ? (
            <Badge variant="warning">Pending</Badge>
          ) : (
            <Badge variant="outline">Upcoming</Badge>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#4F9D69]">{formatDateDisplay(todayStr)}</p>
          <h1 className="mt-0.5 text-xl sm:text-2xl font-bold tracking-tight text-[#202820]">
            {greeting}, {userName.split(" ")[0]}
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-[#788378]">
            {challengeName} ·{" "}
            <span className="font-semibold text-[#202820] tabular-nums">
              Day {dayInfo.currentDay} of {durationDays}
            </span>{" "}
            · {dayInfo.remainingDays} days remaining
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={() => setTaskDialogOpen(true)}>
            <Plus className="h-4 w-4" />
            Add task
          </Button>
          <Button size="sm" asChild>
            <Link href="/learning?tab=timer">
              <Timer className="h-4 w-4" />
              Focus timer
            </Link>
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Today's Routine"
          value={`${liveMetrics.completionRate}%`}
          sublabel={`${liveMetrics.completed}/${liveMetrics.total} tasks completed`}
          icon={<CheckCircle2 className="h-4.5 w-4.5" />}
        />
        <StatCard
          label="Personal Discipline"
          value={`${liveMetrics.disciplineRate}%`}
          sublabel={`Fitness ${liveMetrics.fitnessRate}% · Meditation ${liveMetrics.meditationRate}%`}
          icon={<ShieldCheck className="h-4.5 w-4.5" />}
        />
        <StatCard
          label="Learning Today"
          value={formatMinutesCompact(studyMinutesToday)}
          sublabel={
            remainingStudyMins > 0
              ? `${formatMinutesCompact(remainingStudyMins)} left · ${dsaSolvedToday} DSA solved`
              : `Goal hit · ${dsaSolvedToday} DSA solved`
          }
          icon={<BookOpen className="h-4.5 w-4.5" />}
        />
        <Link href="/finance" className="block">
          <StatCard
            label={`${monthLabel.split(" ")[0]} Kharcha`}
            value={formatCurrency(monthExpense, currency, currencySymbol)}
            sublabel={
              monthlyBudget > 0
                ? `${budgetPct}% of ${formatCurrency(monthlyBudget, currency, currencySymbol)}`
                : `Income ${formatCurrency(monthIncome, currency, currencySymbol)}`
            }
            icon={<Wallet className="h-4.5 w-4.5" />}
            tone={isOverBudget ? "danger" : budgetPct >= 80 ? "warning" : "default"}
            className="hover:border-[#4F9D69] transition-colors h-full"
          />
        </Link>
      </div>

      {criticalPendingToday.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-2xl border border-[#f2e2bf] bg-[#FDFBF5] px-4 py-3 text-xs">
          <div className="text-[#7d5111]">
            <strong className="font-semibold">Streak Rule Watch:</strong>{" "}
            {criticalPendingToday.length} non-negotiable task(s) still pending today:{" "}
            <span className="font-medium">
              {criticalPendingToday.map((c) => c.title_snapshot).join(", ")}
            </span>
          </div>
          <Link
            href="/progress?tab=streaks"
            className="font-semibold text-[#9A6416] hover:underline shrink-0"
          >
            Streak analysis →
          </Link>
        </div>
      )}

      {/* Tab Menu */}
      <PageTabsBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        tabs={[
          { id: "overview", label: "Overview" },
          { id: "tasks", label: "Today's Tasks", badge: occurrences.length },
          { id: "missed", label: "Pending & Missed", badge: missedOrOverdue.length || undefined },
          { id: "quick", label: "Quick Actions" },
        ]}
      />

      {activeTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Left Column: Current/Next + Today's Checklist Preview */}
          <div className="lg:col-span-2 space-y-4">
            {/* Do Next Card */}
            <Card className="border-[#DCEADF] bg-white">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-sm font-semibold text-[#347A4D]">
                    {currentActivity ? "What to do next" : "All scheduled tasks complete"}
                  </CardTitle>
                  <Badge>{currentActivity ? "Actionable" : "Complete"}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {currentActivity ? (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl bg-[#F4FAF5] border border-[#DCEADF] p-3.5">
                      <div className="min-w-0">
                        <p className="text-base font-semibold text-[#202820]">
                          {currentActivity.title_snapshot}
                        </p>
                        <p className="mt-1 text-xs text-[#607060] tabular-nums">
                          {formatTime12h(currentActivity.scheduled_start_time)}
                          {currentActivity.scheduled_end_time
                            ? ` – ${formatTime12h(currentActivity.scheduled_end_time)}`
                            : ""}
                          {currentActivity.target_duration_minutes > 0
                            ? ` · ${formatMinutesCompact(currentActivity.target_duration_minutes)}`
                            : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          onClick={() => toggleQuickComplete(currentActivity)}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Mark done
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setEditingOcc(currentActivity)}>
                          Details
                        </Button>
                      </div>
                    </div>
                    {nextActivity && (
                      <p className="text-xs text-[#788378]">
                        Up next: <strong className="text-[#202820]">{nextActivity.title_snapshot}</strong> at{" "}
                        <span className="tabular-nums">{formatTime12h(nextActivity.scheduled_start_time)}</span>
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-[#607060]">
                    You have finished every scheduled task for today. Take a minute to write your
                    daily journal reflection!
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Compact Today Checklist */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <div>
                  <CardTitle>Today&apos;s Routine</CardTitle>
                  <CardDescription>Tap any row to log actual time, phone-free status, or notes.</CardDescription>
                </div>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/routine">
                    Full timeline <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-2">
                {liveOccurrences.length === 0 ? (
                  <EmptyState
                    icon={<Clock className="h-5 w-5" />}
                    title="No tasks scheduled today"
                    description="Create a routine task to populate your daily checklist."
                    action={
                      <Button size="sm" onClick={() => setTaskDialogOpen(true)}>
                        <Plus className="h-4 w-4" /> Add task
                      </Button>
                    }
                  />
                ) : (
                  liveOccurrences.slice(0, 8).map(renderTaskRow)
                )}
                {liveOccurrences.length > 8 && (
                  <Button variant="outline" size="sm" className="w-full" onClick={() => setActiveTab("tasks")}>
                    View all {liveOccurrences.length} tasks
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Summary Column */}
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle>Daily Progress</CardTitle>
                <CardDescription>Challenge day {dayInfo.currentDay} of {durationDays}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3.5">
                {[
                  { label: "Overall routine", value: liveMetrics.completionRate },
                  { label: "Personal discipline (P1–P5)", value: liveMetrics.disciplineRate },
                  { label: "Learning (S1–S4)", value: liveMetrics.learningRate },
                  { label: "Fitness & food (P4)", value: liveMetrics.fitnessRate },
                  { label: "Meditation (S5)", value: liveMetrics.meditationRate },
                ].map((bar) => (
                  <div key={bar.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#586458]">{bar.label}</span>
                      <span className="font-semibold text-[#202820] tabular-nums">{bar.value}%</span>
                    </div>
                    <Progress value={bar.value} />
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Monthly Finance Snapshot */}
            <Card>
              <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>{monthLabel} Finance</CardTitle>
                  <CardDescription>Monthly expense &amp; budget</CardDescription>
                </div>
                <Link href="/finance" className="text-xs font-semibold text-[#347A4D] hover:underline">
                  Manage
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-2xl font-bold text-[#202820] tabular-nums">
                    {formatCurrency(monthExpense, currency, currencySymbol)}
                  </span>
                  <span className="text-xs text-[#788378] tabular-nums">
                    of {formatCurrency(monthlyBudget, currency, currencySymbol)}
                  </span>
                </div>
                <Progress
                  value={budgetPct}
                  indicatorClassName={isOverBudget ? "bg-[#B84A4A]" : budgetPct >= 80 ? "bg-[#B7791F]" : "bg-[#4F9D69]"}
                />
                <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                  <div className="rounded-xl bg-[#F7FAF7] border border-[#E5EBE5] px-3 py-2">
                    <p className="text-[#788378]">Income</p>
                    <p className="mt-0.5 font-semibold text-[#347A4D] tabular-nums">
                      {formatCurrency(monthIncome, currency, currencySymbol)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F7FAF7] border border-[#E5EBE5] px-3 py-2">
                    <p className="text-[#788378]">Remaining</p>
                    <p
                      className={`mt-0.5 font-semibold tabular-nums ${
                        isOverBudget ? "text-[#B84A4A]" : "text-[#202820]"
                      }`}
                    >
                      {formatCurrency(Math.max(0, monthlyBudget - monthExpense), currency, currencySymbol)}
                    </p>
                  </div>
                </div>
                <Button variant="secondary" size="sm" className="w-full" asChild>
                  <Link href="/finance?tab=transactions">
                    <Plus className="h-4 w-4" />
                    Add Expense / Income
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {activeTab === "tasks" && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle>Complete Daily Checklist</CardTitle>
              <CardDescription>
                {liveMetrics.completed} done · {liveMetrics.upcoming} upcoming · {liveMetrics.missed} missed
              </CardDescription>
            </div>
            <Button size="sm" onClick={() => setTaskDialogOpen(true)}>
              <Plus className="h-4 w-4" /> Add task
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {liveOccurrences.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 className="h-5 w-5" />}
                title="No tasks yet"
                description="Add your first daily task or adjust recurrence in My Routine."
              />
            ) : (
              liveOccurrences.map(renderTaskRow)
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "missed" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#B7791F]" />
              Pending &amp; Missed Tasks
            </CardTitle>
            <CardDescription>
              Tasks past their scheduled time stay pending until you manually mark them complete,
              missed, or skipped.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {missedOrOverdue.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 className="h-5 w-5" />}
                title="Nothing overdue right now"
                description="You are keeping up smoothly with your scheduled timeline."
              />
            ) : (
              missedOrOverdue.map(renderTaskRow)
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "quick" && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => setTaskDialogOpen(true)}
            className="flex flex-col items-start gap-2 rounded-2xl border border-[#E5EBE5] bg-white p-4 text-left hover:border-[#4F9D69] transition-colors cursor-pointer"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF5EC] text-[#347A4D]">
              <Plus className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-[#202820]">Add Task</p>
              <p className="text-xs text-[#788378]">New daily or one-time habit</p>
            </div>
          </button>

          {[
            { href: "/learning?tab=timer", icon: Timer, title: "Focus Session", desc: "Track study time live" },
            { href: "/learning?tab=logs", icon: BookOpen, title: "Add Learning Note", desc: "Log S1–S3 topics" },
            { href: "/learning?tab=meditation", icon: Wind, title: "Meditation", desc: "Morning or night 5m" },
            { href: "/finance?tab=transactions", icon: Wallet, title: "Log Expense", desc: "Track monthly kharcha" },
            { href: "/journal", icon: NotebookPen, title: "Daily Review", desc: "Private reflection" },
            { href: "/routine?tab=discipline", icon: Dumbbell, title: "P1–P5 Check-in", desc: "Wake, sleep & meals" },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex flex-col items-start gap-2 rounded-2xl border border-[#E5EBE5] bg-white p-4 hover:border-[#4F9D69] transition-colors"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF5EC] text-[#347A4D]">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[#202820]">{item.title}</p>
                  <p className="text-xs text-[#788378]">{item.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <TaskFormDialog
        open={taskDialogOpen}
        onOpenChange={setTaskDialogOpen}
        categories={categories}
        defaultDate={todayStr}
        onSaved={() => router.refresh()}
      />
      <OccurrenceActionDialog
        occurrence={editingOcc}
        onOpenChange={(open) => !open && setEditingOcc(null)}
        onOptimisticUpdate={(occId, patch) => applyOptimisticPatch(occId, patch)}
        onUpdated={() => startRefresh(() => router.refresh())}
      />
    </div>
  );
}

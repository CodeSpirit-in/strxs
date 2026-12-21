"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Flame,
  History,
  Lock,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteTaskAction,
  duplicateTaskAction,
  togglePauseTaskAction,
  updateOccurrenceStatusAction,
} from "@/actions/tasks";
import {
  addDaysToDateStr,
  formatDateDisplay,
  formatTime12h,
  timeToMinutes,
} from "@/lib/date";
import { formatMinutesCompact } from "@/lib/utils";
import type {
  Profile,
  Task,
  TaskCategory,
  TaskCompletionLog,
  TaskOccurrence,
  TaskStatus,
} from "@/types/database";
import { PageTabsBar } from "@/components/shared/page-tabs";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { TaskFormDialog } from "./task-form-dialog";
import { OccurrenceActionDialog } from "./occurrence-action-dialog";

function formatCountdown(minutesDelta: number): string {
  if (minutesDelta <= 0) return "Now";
  if (minutesDelta < 60) return `in ${minutesDelta}m`;
  const h = Math.floor(minutesDelta / 60);
  const m = minutesDelta % 60;
  return m === 0 ? `in ${h}h` : `in ${h}h ${m}m`;
}

export function RoutineWorkspace({
  initialTab,
  selectedDate,
  todayStr,
  nowHHMM,
  profile,
  occurrences,
  tasks,
  categories,
  completionLogs,
}: {
  initialTab: string;
  selectedDate: string;
  todayStr: string;
  nowHHMM: string;
  profile: Profile;
  occurrences: TaskOccurrence[];
  tasks: Task[];
  categories: TaskCategory[];
  completionLogs: TaskCompletionLog[];
}) {
  const router = useRouter();
  const [, startRefresh] = useTransition();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editingOcc, setEditingOcc] = useState<TaskOccurrence | null>(null);
  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [overrides, setOverrides] = useState<Record<string, Partial<TaskOccurrence>>>({});
  const reqSeqRef = useRef<Record<string, number>>({});

  const liveOccurrences = useMemo(
    () =>
      occurrences.map((o) => {
        const patch = overrides[o.id];
        return patch ? { ...o, ...patch } : o;
      }),
    [occurrences, overrides]
  );

  const isToday = selectedDate === todayStr;
  const nowMins = timeToMinutes(nowHHMM) ?? 0;

  const sortedOccurrences = [...liveOccurrences].sort((a, b) => {
    const am = timeToMinutes(a.scheduled_start_time) ?? 9999;
    const bm = timeToMinutes(b.scheduled_start_time) ?? 9999;
    return am - bm;
  });

  const currentIdx = isToday
    ? sortedOccurrences.findIndex((o) => {
        const s = timeToMinutes(o.scheduled_start_time);
        const e = timeToMinutes(o.scheduled_end_time);
        return s !== null && e !== null && nowMins >= s && nowMins <= e;
      })
    : -1;

  const nextUpcoming = isToday
    ? sortedOccurrences.find((o) => {
        if (o.status === "completed" || o.status === "skipped") return false;
        const s = timeToMinutes(o.scheduled_start_time);
        return s !== null && s > nowMins;
      }) ?? null
    : null;

  const nextDelta =
    nextUpcoming && timeToMinutes(nextUpcoming.scheduled_start_time) !== null
      ? (timeToMinutes(nextUpcoming.scheduled_start_time) ?? 0) - nowMins
      : null;

  const filteredTasks = tasks.filter(
    (t) => categoryFilter === "all" || t.category_id === categoryFilter
  );

  const categoryById = new Map(categories.map((c) => [c.id, c]));

  // Meal gap calculation for P4
  const breakfastMins = timeToMinutes(profile.breakfast_time);
  const lunchMins = timeToMinutes(profile.lunch_time);
  const dinnerMins = timeToMinutes(profile.dinner_time);
  const bfLunchGap =
    breakfastMins !== null && lunchMins !== null ? lunchMins - breakfastMins : null;
  const lunchDinnerGap =
    lunchMins !== null && dinnerMins !== null ? dinnerMins - lunchMins : null;

  function goToDate(dateStr: string) {
    router.push(`/routine?date=${dateStr}&tab=${activeTab}`);
  }

  function applyOptimisticPatch(id: string, patch: Partial<TaskOccurrence>) {
    setOverrides((prev) => ({ ...prev, [id]: { ...(prev[id] ?? {}), ...patch } }));
  }

  async function setOccurrenceStatusInstant(occ: TaskOccurrence, nextStatus: TaskStatus) {
    const seq = (reqSeqRef.current[occ.id] ?? 0) + 1;
    reqSeqRef.current[occ.id] = seq;
    const prevPatch = overrides[occ.id];
    const previousStatus = occ.status;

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
        toast.error(res.error || "Could not update task. Reverted.");
      }
      return;
    }

    startRefresh(() => {
      router.refresh();
    });
    window.setTimeout(() => {
      if (reqSeqRef.current[occ.id] === seq) {
        setOverrides((prev) => {
          if (!(occ.id in prev)) return prev;
          const copy = { ...prev };
          delete copy[occ.id];
          return copy;
        });
      }
    }, 2500);
  }

  function toggleComplete(occ: TaskOccurrence) {
    const nextStatus: TaskStatus = occ.status === "completed" ? "upcoming" : "completed";
    void setOccurrenceStatusInstant(occ, nextStatus);
  }

  async function handleDuplicate(taskId: string) {
    const res = await duplicateTaskAction(taskId);
    if (res.ok) {
      toast.success(res.message);
      router.refresh();
    } else {
      toast.error(res.error);
    }
  }

  async function handlePauseToggle(task: Task) {
    const res = await togglePauseTaskAction(task.id, !task.is_paused);
    if (res.ok) {
      toast.success(res.message);
      router.refresh();
    } else {
      toast.error(res.error);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingTaskId) return;
    const res = await deleteTaskAction(deletingTaskId);
    if (res.ok) {
      toast.success(res.message);
      router.refresh();
    } else {
      toast.error(res.error);
    }
    setDeletingTaskId(null);
  }

  const disciplineOccs = sortedOccurrences.filter((o) =>
    ["P1", "P2", "P3", "P4", "P5"].includes(o.category_code_snapshot ?? "")
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#202820]">
            My Routine &amp; Schedule
          </h1>
          <p className="text-xs sm:text-sm text-[#788378]">
            Customize tasks and timings without altering past historical days.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => goToDate(addDaysToDateStr(selectedDate, -1))}
          >
            Prev
          </Button>
          <Input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && goToDate(e.target.value)}
            className="h-8 w-auto text-xs"
            aria-label="Select schedule date"
          />
          {!isToday && (
            <Button variant="secondary" size="sm" onClick={() => goToDate(todayStr)}>
              Today
            </Button>
          )}
          <Button
            size="sm"
            onClick={() => {
              setEditingTask(null);
              setTaskDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New task
          </Button>
        </div>
      </div>

      {/* Tab Menu */}
      <PageTabsBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        tabs={[
          { id: "timeline", label: "Daily Timeline", badge: occurrences.length },
          { id: "tasks", label: "Manage Tasks", badge: tasks.length },
          { id: "discipline", label: "P1–P5 Discipline", badge: disciplineOccs.length },
          { id: "history", label: "Change History", badge: completionLogs.length || undefined },
        ]}
      />

      {/* Timeline Tab */}
      {activeTab === "timeline" && (
        <div className="space-y-4">
          {isToday && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-2xl border border-[#DCEADF] bg-[#EAF5EC] px-4 py-3">
                <p className="text-[11px] font-medium text-[#347A4D]">Current Time</p>
                <p className="mt-0.5 text-lg font-bold text-[#202820] tabular-nums">
                  {formatTime12h(nowHHMM)}
                </p>
                <p className="text-xs text-[#546654] truncate">
                  {currentIdx >= 0
                    ? `Active: ${sortedOccurrences[currentIdx].title_snapshot}`
                    : "No scheduled block active right now"}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E5EBE5] bg-white px-4 py-3">
                <p className="text-[11px] font-medium text-[#788378]">Next Upcoming Activity</p>
                <p className="mt-0.5 text-sm font-semibold text-[#202820] truncate">
                  {nextUpcoming ? nextUpcoming.title_snapshot : "No remaining scheduled tasks"}
                </p>
                <p className="text-xs text-[#4F9D69] tabular-nums">
                  {nextUpcoming
                    ? `${formatTime12h(nextUpcoming.scheduled_start_time)} (${formatCountdown(nextDelta ?? 0)})`
                    : formatDateDisplay(selectedDate)}
                </p>
              </div>
            </div>
          )}

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Calendar className="h-4 w-4 text-[#4F9D69]" />
                {formatDateDisplay(selectedDate)}
              </CardTitle>
              <CardDescription>
                Tasks past their end time stay pending until you manually complete or mark them
                missed.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {sortedOccurrences.length === 0 ? (
                <EmptyState
                  icon={<Clock className="h-5 w-5" />}
                  title="No routine blocks for this date"
                  description="Add a recurring or one-time task to build your schedule."
                />
              ) : (
                sortedOccurrences.map((occ, idx) => {
                  const startM = timeToMinutes(occ.scheduled_start_time);
                  const endM = timeToMinutes(occ.scheduled_end_time);
                  const isCurrent = isToday && idx === currentIdx;
                  const isOverdue =
                    isToday && occ.status === "upcoming" && endM !== null && nowMins > endM;
                  const showNowDivider =
                    isToday &&
                    currentIdx === -1 &&
                    startM !== null &&
                    nowMins < startM &&
                    (idx === 0 ||
                      (timeToMinutes(sortedOccurrences[idx - 1].scheduled_start_time) ?? 0) <=
                        nowMins);

                  return (
                    <div key={occ.id} className="space-y-2">
                      {showNowDivider && (
                        <div className="flex items-center gap-2 py-1">
                          <span className="h-2.5 w-2.5 rounded-full bg-[#4F9D69] shrink-0" />
                          <span className="text-[11px] font-semibold text-[#347A4D] tabular-nums shrink-0">
                            NOW · {formatTime12h(nowHHMM)}
                          </span>
                          <div className="h-px flex-1 bg-[#4F9D69]/40" />
                        </div>
                      )}

                      <div
                        className={`flex items-start gap-3 rounded-2xl border p-3.5 transition-colors ${
                          isCurrent
                            ? "border-[#4F9D69] bg-[#EAF5EC]/60"
                            : occ.status === "completed"
                              ? "border-[#DCEADF] bg-[#F7FBF8]"
                              : occ.status === "missed" || isOverdue
                                ? "border-[#f2e2bf] bg-[#FDFBF5]"
                                : "border-[#E5EBE5] bg-white"
                        }`}
                      >
                        <div className="w-[74px] sm:w-[88px] shrink-0 pt-0.5">
                          <p className="text-xs font-semibold text-[#202820] tabular-nums">
                            {formatTime12h(occ.scheduled_start_time)}
                          </p>
                          {occ.scheduled_end_time && (
                            <p className="text-[10px] text-[#788378] tabular-nums">
                              to {formatTime12h(occ.scheduled_end_time)}
                            </p>
                          )}
                        </div>

                        <div className="pt-0.5 shrink-0">
                          <Checkbox
                            checked={occ.status === "completed"}
                            onCheckedChange={() => toggleComplete(occ)}
                            aria-label={`Complete ${occ.title_snapshot}`}
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => setEditingOcc(occ)}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p
                              className={`text-sm font-semibold ${
                                occ.status === "completed"
                                  ? "line-through text-[#6a7a6a]"
                                  : "text-[#202820]"
                              }`}
                            >
                              {occ.title_snapshot}
                            </p>
                            {occ.is_private && <Lock className="h-3 w-3 text-[#788378]" />}
                            {occ.is_streak_critical_snapshot && (
                              <Badge variant="warning" className="text-[10px] px-1.5 py-0">
                                <Flame className="h-2.5 w-2.5" /> Critical
                              </Badge>
                            )}
                            {occ.category_code_snapshot && (
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                {occ.category_code_snapshot}
                              </Badge>
                            )}
                            {isCurrent && <Badge variant="solid">Now</Badge>}
                          </div>
                          {occ.description_snapshot && (
                            <p className="mt-0.5 text-xs text-[#667266] line-clamp-2">
                              {occ.description_snapshot}
                            </p>
                          )}
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[#788378] tabular-nums">
                            {occ.target_duration_minutes > 0 && (
                              <span>Target {formatMinutesCompact(occ.target_duration_minutes)}</span>
                            )}
                            {occ.actual_duration_minutes !== null && (
                              <span className="text-[#347A4D]">
                                Actual {formatMinutesCompact(occ.actual_duration_minutes)}
                              </span>
                            )}
                            {occ.actual_time_value && (
                              <span className="text-[#347A4D]">
                                Logged {formatTime12h(occ.actual_time_value)}
                              </span>
                            )}
                            {occ.phone_free_maintained !== null && (
                              <span
                                className={
                                  occ.phone_free_maintained ? "text-[#347A4D]" : "text-[#B84A4A]"
                                }
                              >
                                Phone-free: {occ.phone_free_maintained ? "Yes" : "No"}
                              </span>
                            )}
                          </div>
                        </button>

                        <div className="shrink-0">
                          {occ.status === "completed" ? (
                            <Badge>Done</Badge>
                          ) : occ.status === "missed" ? (
                            <Badge variant="danger">Missed</Badge>
                          ) : occ.status === "skipped" ? (
                            <Badge variant="neutral">Skipped</Badge>
                          ) : occ.status === "in_progress" ? (
                            <Badge variant="solid">Active</Badge>
                          ) : isOverdue ? (
                            <Badge variant="warning">Pending</Badge>
                          ) : (
                            <Badge variant="outline">Upcoming</Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Manage Recurring Tasks Tab */}
      {activeTab === "tasks" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setCategoryFilter("all")}
                className={`rounded-full px-3 py-1.5 text-xs font-medium cursor-pointer shrink-0 ${
                  categoryFilter === "all"
                    ? "bg-[#4F9D69] text-white"
                    : "border border-[#E5EBE5] bg-white text-[#586458]"
                }`}
              >
                All ({tasks.length})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium cursor-pointer shrink-0 ${
                    categoryFilter === cat.id
                      ? "bg-[#4F9D69] text-white"
                      : "border border-[#E5EBE5] bg-white text-[#586458]"
                  }`}
                >
                  {cat.code}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredTasks.map((task) => {
              const cat = task.category_id ? categoryById.get(task.category_id) : undefined;
              return (
                <Card key={task.id} className={task.is_paused ? "opacity-75 bg-[#FAFCFA]" : ""}>
                  <CardContent className="p-4 flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-sm font-semibold text-[#202820]">{task.title}</h3>
                          {task.is_private && <Lock className="h-3.5 w-3.5 text-[#788378]" />}
                          {task.is_streak_critical && (
                            <Badge variant="warning" className="text-[10px]">
                              <Flame className="h-2.5 w-2.5" /> Streak Rule
                            </Badge>
                          )}
                          {task.is_paused && <Badge variant="warning">Paused</Badge>}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#788378]">
                          {cat && <Badge variant="outline">{cat.code} · {cat.name}</Badge>}
                          <Badge variant="neutral" className="capitalize">{task.recurrence_type}</Badge>
                          <Badge variant="outline" className="capitalize">{task.priority}</Badge>
                        </div>
                      </div>
                    </div>

                    {task.description && (
                      <p className="text-xs text-[#667266] line-clamp-2">{task.description}</p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#586458] tabular-nums pt-1 border-t border-[#EEF2EE]">
                      <span>
                        {formatTime12h(task.start_time)}
                        {task.end_time ? ` – ${formatTime12h(task.end_time)}` : ""}
                        {task.target_duration_minutes > 0
                          ? ` · ${formatMinutesCompact(task.target_duration_minutes)}`
                          : ""}
                      </span>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="iconSm"
                          title={task.is_paused ? "Resume task" : "Pause task"}
                          onClick={() => handlePauseToggle(task)}
                        >
                          {task.is_paused ? (
                            <Play className="h-3.5 w-3.5 text-[#347A4D]" />
                          ) : (
                            <Pause className="h-3.5 w-3.5" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="iconSm"
                          title="Duplicate"
                          onClick={() => handleDuplicate(task.id)}
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="iconSm"
                          title="Edit"
                          onClick={() => {
                            setEditingTask(task);
                            setTaskDialogOpen(true);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="iconSm"
                          title="Remove"
                          onClick={() => setDeletingTaskId(task.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-[#B84A4A]" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {filteredTasks.length === 0 && (
            <EmptyState
              icon={<Clock className="h-5 w-5" />}
              title="No tasks in this category"
              description="Click New task to create a customizable habit or scheduled activity."
            />
          )}
        </div>
      )}

      {/* P1-P5 Discipline Check-in Tab */}
      {activeTab === "discipline" && (
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Meal Gap Check (P4)</CardTitle>
              <CardDescription>
                Configured minimum gap: {formatMinutesCompact(profile.min_meal_gap_minutes)} between
                meals. Customize timings in Settings.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] p-3">
                <p className="text-[#788378]">Breakfast target</p>
                <p className="mt-1 text-sm font-semibold tabular-nums">
                  {formatTime12h(profile.breakfast_time)}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] p-3">
                <p className="text-[#788378]">Lunch target</p>
                <p className="mt-1 text-sm font-semibold tabular-nums">
                  {formatTime12h(profile.lunch_time)}
                </p>
                {bfLunchGap !== null && (
                  <p
                    className={`mt-1 text-[11px] ${
                      bfLunchGap >= profile.min_meal_gap_minutes
                        ? "text-[#347A4D]"
                        : "text-[#9A6416]"
                    }`}
                  >
                    Gap: {formatMinutesCompact(bfLunchGap)}
                  </p>
                )}
              </div>
              <div className="rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] p-3">
                <p className="text-[#788378]">Dinner target</p>
                <p className="mt-1 text-sm font-semibold tabular-nums">
                  {formatTime12h(profile.dinner_time)}
                </p>
                {lunchDinnerGap !== null && (
                  <p
                    className={`mt-1 text-[11px] ${
                      lunchDinnerGap >= profile.min_meal_gap_minutes
                        ? "text-[#347A4D]"
                        : "text-[#9A6416]"
                    }`}
                  >
                    Gap: {formatMinutesCompact(lunchDinnerGap)}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Personal Discipline Check-in (P1–P5)</CardTitle>
              <CardDescription>
                Tap any habit to record actual wake-up time, bedtime, phone-free compliance, or
                exercise minutes.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {disciplineOccs.length === 0 ? (
                <div className="flex items-center gap-2 text-xs text-[#788378] py-4">
                  <AlertCircle className="h-4 w-4" /> No P1–P5 tasks scheduled for this date.
                </div>
              ) : (
                disciplineOccs.map((occ) => (
                  <div
                    key={occ.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E5EBE5] bg-white p-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="outline">{occ.category_code_snapshot}</Badge>
                        <p className="text-sm font-semibold text-[#202820] truncate">
                          {occ.title_snapshot}
                        </p>
                        {occ.is_private && <Lock className="h-3 w-3 text-[#788378]" />}
                      </div>
                      <p className="mt-1 text-xs text-[#788378] tabular-nums">
                        Target {formatTime12h(occ.scheduled_start_time)}
                        {occ.actual_time_value
                          ? ` · Logged ${formatTime12h(occ.actual_time_value)}`
                          : ""}
                        {occ.phone_free_maintained !== null
                          ? ` · Phone-free: ${occ.phone_free_maintained ? "Yes" : "No"}`
                          : ""}
                      </p>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => setEditingOcc(occ)}>
                      {occ.status === "completed" ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Logged
                        </>
                      ) : (
                        "Log check-in"
                      )}
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Audit History Tab */}
      {activeTab === "history" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <History className="h-4 w-4 text-[#4F9D69]" />
              Immutable Status Change History
            </CardTitle>
            <CardDescription>
              Every completion, undo, missed mark, and timer update for {selectedDate}.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {completionLogs.length === 0 ? (
              <EmptyState
                icon={<History className="h-5 w-5" />}
                title="No status updates recorded yet"
                description="Mark any task complete or update its status to see the audit log here."
              />
            ) : (
              completionLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-medium text-[#202820]">
                      {log.previous_status ?? "none"} →{" "}
                      <span className="text-[#347A4D] font-semibold">{log.new_status}</span>
                    </span>
                    <span className="ml-2 text-[#788378]">via {log.source}</span>
                    {log.note && <p className="mt-0.5 text-[#667266]">{log.note}</p>}
                  </div>
                  <span className="text-[11px] text-[#788378] tabular-nums shrink-0">
                    {new Date(log.changed_at).toLocaleTimeString("en-IN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      <TaskFormDialog
        open={taskDialogOpen}
        onOpenChange={setTaskDialogOpen}
        categories={categories}
        task={editingTask}
        defaultDate={selectedDate}
        onSaved={() => router.refresh()}
      />
      <OccurrenceActionDialog
        occurrence={editingOcc}
        onOpenChange={(open) => !open && setEditingOcc(null)}
        onOptimisticUpdate={(occId, patch) => applyOptimisticPatch(occId, patch)}
        onUpdated={() => startRefresh(() => router.refresh())}
      />
      <ConfirmDialog
        open={Boolean(deletingTaskId)}
        onOpenChange={(open) => !open && setDeletingTaskId(null)}
        title="Remove task from schedule?"
        description="This task will be retired from upcoming days. All previous completion history will stay safely intact."
        confirmLabel="Remove task"
        destructive
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

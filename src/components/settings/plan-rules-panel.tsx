"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Flame,
  Loader2,
  NotebookPen,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  rebuildUserPlanAction,
  updateJournalQuestionsAction,
  updateStreakRulesAction,
} from "@/actions/settings";
import { DEFAULT_JOURNAL_QUESTIONS } from "@/lib/defaults";
import type {
  JournalQuestion,
  Profile,
  StreakBreakAction,
  StreakRuleMode,
  Task,
} from "@/types/database";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

export function PlanRulesPanel({
  profile,
  activeTasks,
}: {
  profile: Profile;
  activeTasks: Task[];
}) {
  const router = useRouter();

  // Streak Rules state
  const [ruleMode, setRuleMode] = useState<StreakRuleMode>(
    profile.streak_rule_mode ?? "completion_percent"
  );
  const [thresholdPct, setThresholdPct] = useState<number>(
    profile.streak_threshold_percent ?? 80
  );
  const [breakAction, setBreakAction] = useState<StreakBreakAction>(
    profile.streak_break_action ?? "notify"
  );
  const [criticalIds, setCriticalIds] = useState<string[]>(
    activeTasks.filter((t) => t.is_streak_critical).map((t) => t.id)
  );
  const [savingRules, setSavingRules] = useState(false);

  // Journal Questions state
  const [questions, setQuestions] = useState<JournalQuestion[]>(
    Array.isArray(profile.custom_journal_questions) && profile.custom_journal_questions.length > 0
      ? profile.custom_journal_questions
      : DEFAULT_JOURNAL_QUESTIONS
  );
  const [newQLabel, setNewQLabel] = useState("");
  const [savingQuestions, setSavingQuestions] = useState(false);

  // Rebuild / Reset Plan state
  const [restartToo, setRestartToo] = useState(false);
  const [confirmMode, setConfirmMode] = useState<"blank" | "preset" | "reopen_wizard" | null>(null);

  function toggleCriticalTask(taskId: string) {
    setCriticalIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  }

  async function handleSaveRules() {
    setSavingRules(true);
    try {
      const res = await updateStreakRulesAction({
        streak_rule_mode: ruleMode,
        streak_threshold_percent: thresholdPct,
        streak_break_action: breakAction,
        critical_task_ids: criticalIds,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      router.refresh();
    } finally {
      setSavingRules(false);
    }
  }

  function addQuestion() {
    if (!newQLabel.trim()) return;
    setQuestions((prev) => [
      ...prev,
      {
        id: `q_${Date.now()}`,
        label: newQLabel.trim(),
        placeholder: "Write your reflection...",
        required: false,
      },
    ]);
    setNewQLabel("");
  }

  function moveQuestion(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= questions.length) return;
    setQuestions((prev) => {
      const copy = [...prev];
      const temp = copy[idx];
      copy[idx] = copy[target];
      copy[target] = temp;
      return copy;
    });
  }

  async function handleSaveQuestions() {
    const valid = questions.filter((q) => q.label.trim().length >= 2);
    if (valid.length === 0) {
      toast.error("Keep at least 1 valid journal question.");
      return;
    }
    setSavingQuestions(true);
    try {
      const res = await updateJournalQuestionsAction(valid);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      router.refresh();
    } finally {
      setSavingQuestions(false);
    }
  }

  async function handleConfirmRebuild() {
    if (!confirmMode) return;
    const res = await rebuildUserPlanAction({
      mode: confirmMode,
      restart_challenge: restartToo,
    });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    if (res.data?.redirectTo) {
      router.push(res.data.redirectTo);
      router.refresh();
      return;
    }
    toast.success(res.message);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {/* Streak & Restart Rules */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Flame className="h-4 w-4 text-[#4F9D69]" />
            Streak &amp; Restart Rules
          </CardTitle>
          <CardDescription>
            Choose exactly which missed tasks or completion percentage break/restart your streak.
            Applies only to your account.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {[
              { id: "completion_percent" as StreakRuleMode, title: "Completion % Only", desc: "Hit your daily target %" },
              { id: "critical_tasks" as StreakRuleMode, title: "Critical Tasks Only", desc: "Must complete selected tasks" },
              { id: "both" as StreakRuleMode, title: "Strict (Both)", desc: "Target % + all critical tasks" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRuleMode(opt.id)}
                className={`rounded-xl border p-3 text-left cursor-pointer ${
                  ruleMode === opt.id
                    ? "border-[#4F9D69] bg-[#EAF5EC]"
                    : "border-[#E5EBE5] bg-white hover:bg-[#FAFCFA]"
                }`}
              >
                <p className="text-xs font-semibold text-[#202820]">{opt.title}</p>
                <p className="text-[11px] text-[#667266] mt-0.5">{opt.desc}</p>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
            {ruleMode !== "critical_tasks" && (
              <div className="space-y-1.5">
                <Label>Daily completion threshold (%)</Label>
                <Input
                  type="number"
                  min={1}
                  max={100}
                  value={thresholdPct}
                  onChange={(e) => setThresholdPct(Number(e.target.value))}
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label>When rule is missed</Label>
              <select
                value={breakAction}
                onChange={(e) => setBreakAction(e.target.value as StreakBreakAction)}
                className="flex h-10 w-full rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm"
              >
                <option value="prompt_restart">Show analysis &amp; prompt optional restart</option>
                <option value="notify">Show streak-break analysis notification</option>
                <option value="streak_only">Reset streak counter only</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#E5EBE5]">
            <div className="flex items-center justify-between">
              <Label>Select non-negotiable (streak-critical) tasks</Label>
              <Badge variant="outline">{criticalIds.length} selected</Badge>
            </div>
            {activeTasks.length === 0 ? (
              <p className="text-xs text-[#788378]">
                No active tasks yet. Create tasks in My Routine to mark any as streak-critical.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                {activeTasks.map((t) => {
                  const checked = criticalIds.includes(t.id);
                  return (
                    <label
                      key={t.id}
                      className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs cursor-pointer ${
                        checked
                          ? "border-[#B7791F] bg-[#FDFBF5]"
                          : "border-[#E5EBE5] bg-[#FAFCFA]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCriticalTask(t.id)}
                        className="h-4 w-4 accent-[#B7791F]"
                      />
                      <span className="font-medium text-[#202820] truncate">{t.title}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <Button onClick={handleSaveRules} disabled={savingRules}>
            {savingRules ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Streak Rules
          </Button>
        </CardContent>
      </Card>

      {/* Custom Journal Questions Builder */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <NotebookPen className="h-4 w-4 text-[#4F9D69]" />
              My Journal Questions
            </CardTitle>
            <CardDescription>
              Edit, add, remove, or reorder the daily questions asked only to you. Past journal
              answers remain preserved.
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setQuestions(DEFAULT_JOURNAL_QUESTIONS)}
          >
            Reset defaults
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            {questions.map((q, idx) => (
              <div
                key={q.id}
                className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] p-2.5"
              >
                <span className="text-xs font-bold text-[#788378] w-6 shrink-0">{idx + 1}.</span>
                <Input
                  value={q.label}
                  onChange={(e) =>
                    setQuestions((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                    )
                  }
                  className="flex-1 h-9 text-xs"
                />
                <div className="flex items-center gap-1 shrink-0">
                  <label className="flex items-center gap-1 text-[11px] text-[#586458] mr-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(q.required)}
                      onChange={(e) =>
                        setQuestions((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, required: e.target.checked } : item
                          )
                        )
                      }
                      className="h-3.5 w-3.5 accent-[#4F9D69]"
                    />
                    Req
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="iconSm"
                    disabled={idx === 0}
                    onClick={() => moveQuestion(idx, -1)}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="iconSm"
                    disabled={idx === questions.length - 1}
                    onClick={() => moveQuestion(idx, 1)}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="iconSm"
                    disabled={questions.length <= 1}
                    onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-[#B84A4A]" />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <Input
              placeholder="Add a custom daily question..."
              value={newQLabel}
              onChange={(e) => setNewQLabel(e.target.value)}
              className="flex-1 h-9 text-xs"
            />
            <Button type="button" variant="secondary" size="sm" onClick={addQuestion}>
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          </div>

          <Button onClick={handleSaveQuestions} disabled={savingQuestions}>
            {savingQuestions ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Journal Questions
          </Button>
        </CardContent>
      </Card>

      {/* Reset / Rebuild Plan */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <RotateCcw className="h-4 w-4 text-[#4F9D69]" />
            Reset or Rebuild My Plan
          </CardTitle>
          <CardDescription>
            Change your own routine structure anytime without affecting other users or deleting past
            completed history. Current mode:{" "}
            <strong className="capitalize text-[#202820]">{profile.plan_mode ?? "custom"}</strong>.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <label className="flex items-center gap-2 text-xs text-[#3b463b] cursor-pointer">
            <input
              type="checkbox"
              checked={restartToo}
              onChange={(e) => setRestartToo(e.target.checked)}
              className="h-4 w-4 accent-[#4F9D69]"
            />
            <span>Also archive current challenge &amp; restart from Day 1 today</span>
          </label>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="outline" onClick={() => setConfirmMode("reopen_wizard")}>
              Re-open Setup Wizard
            </Button>
            <Button variant="secondary" onClick={() => setConfirmMode("preset")}>
              Load 90-Day Dev Preset
            </Button>
            <Button variant="destructiveOutline" onClick={() => setConfirmMode("blank")}>
              Clear Routine &amp; Start Blank
            </Button>
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(confirmMode)}
        onOpenChange={(open) => !open && setConfirmMode(null)}
        title={
          confirmMode === "blank"
            ? "Clear future routine and start blank?"
            : confirmMode === "preset"
              ? "Load the optional 90-Day Dev & Discipline Preset?"
              : "Re-open the customization wizard?"
        }
        description={
          confirmMode === "reopen_wizard"
            ? "You can reconfigure your pillars, streak rules, and journal questions step by step. Your past records remain safe."
            : "Your current active future tasks will be soft-retired (all historical completion logs and journals stay safely preserved). Only your account is changed."
        }
        confirmLabel="Yes, continue"
        destructive={confirmMode === "blank"}
        onConfirm={handleConfirmRebuild}
      />
    </div>
  );
}

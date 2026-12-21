"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bell,
  CheckCircle2,
  Flame,
  Layers,
  Loader2,
  NotebookPen,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { completeOnboardingAction } from "@/actions/onboarding";
import {
  CURRENCY_OPTIONS,
  DEFAULT_DISCIPLINE_PRESET_META,
  DEFAULT_JOURNAL_QUESTIONS,
  TIMEZONE_OPTIONS,
} from "@/lib/defaults";
import type {
  CategoryGroupType,
  JournalQuestion,
  PlanMode,
  StreakBreakAction,
  StreakRuleMode,
} from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";

interface EditablePillar {
  code: string;
  name: string;
  group_type: CategoryGroupType;
  description: string;
  daily_target_minutes: number;
  start_time: string;
  end_time: string;
  is_private: boolean;
  is_streak_critical: boolean;
  create_default_task: boolean;
  enabled: boolean;
}

const INITIAL_EDITABLE_PILLARS: EditablePillar[] = [
  { code: "P1", name: "Morning Routine", group_type: "discipline", description: "Wake up on target & phone-free morning", daily_target_minutes: 60, start_time: "06:00", end_time: "07:00", is_private: false, is_streak_critical: true, create_default_task: true, enabled: true },
  { code: "P2", name: "Sleep Discipline", group_type: "discipline", description: "Phone away before sleep & bedtime target", daily_target_minutes: 0, start_time: "22:30", end_time: "23:30", is_private: false, is_streak_critical: false, create_default_task: true, enabled: true },
  { code: "P3", name: "Personal Commitment", group_type: "personal", description: "Private rule visible only to you", daily_target_minutes: 0, start_time: "21:30", end_time: "21:45", is_private: true, is_streak_critical: false, create_default_task: true, enabled: false },
  { code: "P4", name: "Fitness & Food", group_type: "fitness", description: "Exercise & healthy meal timing", daily_target_minutes: 45, start_time: "07:00", end_time: "07:45", is_private: false, is_streak_critical: true, create_default_task: true, enabled: true },
  { code: "P5", name: "Daily Review", group_type: "discipline", description: "End-of-day check-in & journal", daily_target_minutes: 10, start_time: "22:00", end_time: "22:10", is_private: false, is_streak_critical: false, create_default_task: true, enabled: true },
  { code: "S1", name: "Primary Skill / Study", group_type: "learning", description: "Core skill, career, or exam study (e.g., Full Stack, UPSC, Design)", daily_target_minutes: 60, start_time: "10:00", end_time: "11:00", is_private: false, is_streak_critical: false, create_default_task: true, enabled: true },
  { code: "S2", name: "Reading / Knowledge", group_type: "learning", description: "Books, articles, or technical notes", daily_target_minutes: 30, start_time: "11:00", end_time: "11:30", is_private: false, is_streak_critical: false, create_default_task: true, enabled: false },
  { code: "S3", name: "Deep Concepts", group_type: "learning", description: "Theory or deep study (e.g., DSA concepts)", daily_target_minutes: 60, start_time: "12:00", end_time: "13:00", is_private: false, is_streak_critical: false, create_default_task: true, enabled: false },
  { code: "S4", name: "Daily Practice", group_type: "learning", description: "Hands-on practice or problem solving", daily_target_minutes: 60, start_time: "13:00", end_time: "14:00", is_private: false, is_streak_critical: false, create_default_task: true, enabled: false },
  { code: "S5", name: "Meditation", group_type: "meditation", description: "Morning & night mindfulness", daily_target_minutes: 10, start_time: "06:20", end_time: "06:30", is_private: false, is_streak_critical: false, create_default_task: true, enabled: true },
];

const STEPS = [
  { id: 1, title: "Plan & Profile", icon: Sparkles },
  { id: 2, title: "Your P & S Pillars", icon: Layers },
  { id: 3, title: "Streak Rules", icon: Flame },
  { id: 4, title: "Journal Questions", icon: NotebookPen },
  { id: 5, title: "Reminders", icon: Bell },
];

export function OnboardingWizard({
  initialName,
  defaultStartDate,
  defaultTimezone,
}: {
  initialName: string;
  defaultStartDate: string;
  defaultTimezone: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);

  const [planMode, setPlanMode] = useState<PlanMode>("custom");
  const [pillars, setPillars] = useState<EditablePillar[]>(INITIAL_EDITABLE_PILLARS);
  const [questions, setQuestions] = useState<JournalQuestion[]>(DEFAULT_JOURNAL_QUESTIONS);
  const [newPillarCode, setNewPillarCode] = useState("");
  const [newPillarName, setNewPillarName] = useState("");
  const [newQuestionText, setNewQuestionText] = useState("");

  const [form, setForm] = useState({
    full_name: initialName || "",
    challenge_name: "CHANGE MYSELF – 90 DAYS",
    start_date: defaultStartDate,
    duration_days: 90,
    timezone: defaultTimezone || "Asia/Kolkata",
    currency: "INR",
    default_monthly_budget: 15000,
    wake_time: "06:00",
    phone_free_until: "07:00",
    sleep_time: "23:30",
    pre_sleep_phone_cutoff: "22:30",
    breakfast_time: "09:30",
    lunch_time: "15:00",
    dinner_time: "20:00",
    min_meal_gap_minutes: 240,
    daily_fullstack_minutes: 60,
    daily_tech_minutes: 30,
    daily_dsa_concept_minutes: 60,
    daily_dsa_practice_minutes: 60,
    daily_meditation_morning_minutes: 5,
    daily_meditation_night_minutes: 5,
    daily_exercise_minutes: 45,
    private_commitment_title: "Personal Commitment",
    private_commitment_note: "",
    streak_rule_mode: "both" as StreakRuleMode,
    streak_threshold_percent: 80,
    streak_break_action: "prompt_restart" as StreakBreakAction,
    in_app_enabled: true,
    wake_reminder: true,
    learning_reminder: true,
    dsa_reminder: true,
    meal_reminders: true,
    exercise_reminder: true,
    meditation_reminder: true,
    sleep_reminder: true,
  });

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function updatePillar(idx: number, patch: Partial<EditablePillar>) {
    setPillars((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  }

  function addCustomPillar() {
    if (!newPillarCode.trim() || !newPillarName.trim()) return;
    setPillars((prev) => [
      ...prev,
      {
        code: newPillarCode.trim().toUpperCase(),
        name: newPillarName.trim(),
        group_type: "custom",
        description: "",
        daily_target_minutes: 30,
        start_time: "",
        end_time: "",
        is_private: false,
        is_streak_critical: false,
        create_default_task: true,
        enabled: true,
      },
    ]);
    setNewPillarCode("");
    setNewPillarName("");
  }

  function addQuestion() {
    if (!newQuestionText.trim()) return;
    setQuestions((prev) => [
      ...prev,
      {
        id: `q_${Date.now()}`,
        label: newQuestionText.trim(),
        placeholder: "Write your reflection...",
        required: false,
      },
    ]);
    setNewQuestionText("");
  }

  async function handleFinish() {
    if (!form.full_name.trim()) {
      toast.error("Please enter your full name in Step 1.");
      setStep(1);
      return;
    }
    setSaving(true);
    try {
      const res = await completeOnboardingAction({
        ...form,
        plan_mode: planMode,
        selected_pillars: planMode === "blank" ? [] : pillars,
        custom_journal_questions: questions,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Your personalized workspace is ready!");
      router.push("/");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  const progressPct = (step / STEPS.length) * 100;

  return (
    <div className="min-h-screen bg-[#F7FAF7] px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#4F9D69] text-white">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-[#202820]">
                Build Your Own 90-Day Plan
              </h1>
              <p className="text-xs text-[#788378]">
                Only the pillars, rules &amp; questions you pick will be saved to your account.
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#347A4D] tabular-nums">
            {step}/{STEPS.length}
          </span>
        </div>

        <Progress value={progressPct} />

        {/* Stepper Tabs */}
        <div className="grid grid-cols-5 gap-1 rounded-2xl border border-[#E5EBE5] bg-white p-1.5">
          {STEPS.map((s) => {
            const Icon = s.icon;
            const active = s.id === step;
            const done = s.id < step;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={`flex items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-[10px] sm:text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-[#4F9D69] text-white"
                    : done
                      ? "bg-[#EAF5EC] text-[#347A4D]"
                      : "text-[#788378] hover:bg-[#F7FAF7]"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden md:inline truncate">{s.title}</span>
              </button>
            );
          })}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{STEPS[step - 1].title}</CardTitle>
            <CardDescription>
              {step === 1 && "Choose whether to build your own plan, start blank, or load the optional preset."}
              {step === 2 && "Enable, rename, or remove P1–P5 & S1–S5 pillars — or add your own custom ones."}
              {step === 3 && "Define exactly which missed tasks break or restart your streak."}
              {step === 4 && "Customize the daily journal questions asked to you every evening."}
              {step === 5 && "Choose your reminders and launch your personalized account."}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {step === 1 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    {
                      id: "custom" as PlanMode,
                      title: "Build My Own",
                      desc: "Pick & rename only the P/S habits you want.",
                    },
                    {
                      id: "blank" as PlanMode,
                      title: "Start Blank",
                      desc: "Empty routine — zero preset tasks added.",
                    },
                    {
                      id: "preset" as PlanMode,
                      title: "Use Dev Preset",
                      desc: "Optional P1–P5 & S1–S5 Full Stack/DSA blueprint.",
                    },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setPlanMode(mode.id)}
                      className={`rounded-2xl border p-3.5 text-left transition-colors cursor-pointer ${
                        planMode === mode.id
                          ? "border-[#4F9D69] bg-[#EAF5EC]"
                          : "border-[#E5EBE5] bg-white hover:bg-[#FAFCFA]"
                      }`}
                    >
                      <p className="text-xs font-bold text-[#202820]">{mode.title}</p>
                      <p className="mt-1 text-[11px] text-[#667266] leading-snug">{mode.desc}</p>
                    </button>
                  ))}
                </div>

                {planMode === "preset" && (
                  <div className="flex items-start gap-2 rounded-xl border border-[#DCEADF] bg-[#F4FAF5] p-3 text-xs text-[#347A4D]">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <p>{DEFAULT_DISCIPLINE_PRESET_META.description}</p>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="full_name">Full name</Label>
                    <Input
                      id="full_name"
                      value={form.full_name}
                      onChange={(e) => update("full_name", e.target.value)}
                      placeholder="Your name"
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="challenge_name">Challenge name</Label>
                    <Input
                      id="challenge_name"
                      value={form.challenge_name}
                      onChange={(e) => update("challenge_name", e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="start_date">Start date</Label>
                    <Input
                      id="start_date"
                      type="date"
                      value={form.start_date}
                      onChange={(e) => update("start_date", e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="duration_days">Duration (days)</Label>
                    <Input
                      id="duration_days"
                      type="number"
                      min={7}
                      max={365}
                      value={form.duration_days}
                      onChange={(e) => update("duration_days", Number(e.target.value))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="timezone">Time zone</Label>
                    <select
                      id="timezone"
                      value={form.timezone}
                      onChange={(e) => update("timezone", e.target.value)}
                      className="flex h-10 w-full rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm"
                    >
                      {TIMEZONE_OPTIONS.map((tz) => (
                        <option key={tz.value} value={tz.value}>{tz.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="currency">Currency &amp; monthly budget</Label>
                    <div className="flex gap-2">
                      <select
                        id="currency"
                        value={form.currency}
                        onChange={(e) => update("currency", e.target.value)}
                        className="h-10 rounded-xl border border-[#E5EBE5] bg-white px-2 text-xs"
                      >
                        {CURRENCY_OPTIONS.map((c) => (
                          <option key={c.code} value={c.code}>{c.code}</option>
                        ))}
                      </select>
                      <Input
                        type="number"
                        min={0}
                        step="100"
                        value={form.default_monthly_budget}
                        onChange={(e) => update("default_monthly_budget", Number(e.target.value))}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                {planMode === "blank" ? (
                  <div className="rounded-2xl border border-dashed border-[#CBD8CB] bg-[#FAFCFA] p-6 text-center text-xs text-[#667266] space-y-2">
                    <p className="font-semibold text-[#202820]">Blank Mode Selected</p>
                    <p>
                      No P1–P5 or S1–S5 categories/tasks will be added to your database. After
                      setup, create only the habits you personally want in My Routine.
                    </p>
                  </div>
                ) : (
                  <>
                    {planMode === "preset" && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] p-3">
                        <div className="space-y-1">
                          <Label className="text-[11px]">Wake</Label>
                          <Input type="time" value={form.wake_time} onChange={(e) => update("wake_time", e.target.value)} className="h-8 text-xs" />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[11px]">Phone-free until</Label>
                          <Input type="time" value={form.phone_free_until} onChange={(e) => update("phone_free_until", e.target.value)} className="h-8 text-xs" />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[11px]">Sleep</Label>
                          <Input type="time" value={form.sleep_time} onChange={(e) => update("sleep_time", e.target.value)} className="h-8 text-xs" />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[11px]">Dinner</Label>
                          <Input type="time" value={form.dinner_time} onChange={(e) => update("dinner_time", e.target.value)} className="h-8 text-xs" />
                        </div>
                      </div>
                    )}

                    <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                      {pillars.map((p, idx) => (
                        <div
                          key={`${p.code}-${idx}`}
                          className={`rounded-xl border p-3 space-y-2 ${
                            p.enabled ? "border-[#DCEADF] bg-[#F7FBF8]" : "border-[#E5EBE5] bg-white opacity-70"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <input
                                type="checkbox"
                                checked={p.enabled}
                                onChange={(e) => updatePillar(idx, { enabled: e.target.checked })}
                                className="h-4 w-4 accent-[#4F9D69] shrink-0"
                              />
                              <span className="text-xs font-bold text-[#347A4D] w-8 shrink-0">
                                {p.code}
                              </span>
                              <Input
                                value={p.name}
                                onChange={(e) => updatePillar(idx, { name: e.target.value })}
                                className="h-8 text-xs flex-1"
                              />
                            </div>
                            <label className="flex items-center gap-1 text-[10px] font-medium text-[#9A6416] shrink-0 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={p.is_streak_critical}
                                onChange={(e) =>
                                  updatePillar(idx, { is_streak_critical: e.target.checked })
                                }
                                className="h-3.5 w-3.5 accent-[#B7791F]"
                              />
                              Streak Rule
                            </label>
                          </div>
                          {p.enabled && (
                            <div className="grid grid-cols-3 gap-2 pl-6">
                              <Input
                                type="time"
                                value={p.start_time}
                                onChange={(e) => updatePillar(idx, { start_time: e.target.value })}
                                className="h-8 text-xs"
                              />
                              <Input
                                type="number"
                                min={0}
                                max={600}
                                value={p.daily_target_minutes}
                                onChange={(e) =>
                                  updatePillar(idx, { daily_target_minutes: Number(e.target.value) })
                                }
                                className="h-8 text-xs"
                                placeholder="Min"
                              />
                              <select
                                value={p.group_type}
                                onChange={(e) =>
                                  updatePillar(idx, {
                                    group_type: e.target.value as CategoryGroupType,
                                  })
                                }
                                className="h-8 rounded-xl border border-[#E5EBE5] bg-white px-2 text-xs"
                              >
                                <option value="discipline">Discipline</option>
                                <option value="learning">Learning</option>
                                <option value="fitness">Fitness</option>
                                <option value="meditation">Meditation</option>
                                <option value="personal">Personal</option>
                                <option value="custom">Custom</option>
                              </select>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="flex gap-2 pt-2 border-t border-[#E5EBE5]">
                      <Input
                        placeholder="Code (e.g. C1)"
                        value={newPillarCode}
                        onChange={(e) => setNewPillarCode(e.target.value)}
                        className="w-24 h-9 text-xs"
                      />
                      <Input
                        placeholder="Add your own pillar (e.g., Reading, English, Gym)"
                        value={newPillarName}
                        onChange={(e) => setNewPillarName(e.target.value)}
                        className="flex-1 h-9 text-xs"
                      />
                      <Button type="button" variant="secondary" size="sm" onClick={addCustomPillar}>
                        <Plus className="h-3.5 w-3.5" /> Add
                      </Button>
                    </div>
                  </>
                )}
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>When does your streak break or trigger a restart warning?</Label>
                  <div className="grid grid-cols-1 gap-2">
                    {[
                      { id: "completion_percent" as StreakRuleMode, title: "Daily Completion % Only", desc: "Streak continues if you complete at least your chosen % of tasks." },
                      { id: "critical_tasks" as StreakRuleMode, title: "Non-Negotiable Tasks Only", desc: "Missing ANY task marked as Streak Rule breaks your streak." },
                      { id: "both" as StreakRuleMode, title: "Both (Strict Mode)", desc: "Must hit your daily % AND finish every Streak Rule task." },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => update("streak_rule_mode", opt.id)}
                        className={`rounded-xl border p-3 text-left cursor-pointer ${
                          form.streak_rule_mode === opt.id
                            ? "border-[#4F9D69] bg-[#EAF5EC]"
                            : "border-[#E5EBE5] bg-white"
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#202820]">{opt.title}</p>
                        <p className="text-[11px] text-[#667266] mt-0.5">{opt.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {form.streak_rule_mode !== "critical_tasks" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="streak_pct">Daily completion threshold (%)</Label>
                    <Input
                      id="streak_pct"
                      type="number"
                      min={1}
                      max={100}
                      value={form.streak_threshold_percent}
                      onChange={(e) => update("streak_threshold_percent", Number(e.target.value))}
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="streak_action">If a streak rule is missed</Label>
                  <select
                    id="streak_action"
                    value={form.streak_break_action}
                    onChange={(e) =>
                      update("streak_break_action", e.target.value as StreakBreakAction)
                    }
                    className="flex h-10 w-full rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm"
                  >
                    <option value="prompt_restart">Show analysis &amp; prompt optional challenge restart</option>
                    <option value="notify">Show streak-break analysis notification</option>
                    <option value="streak_only">Reset streak counter only (keep challenge day)</option>
                  </select>
                  <p className="text-[11px] text-[#788378]">
                    Your historical logs are never automatically deleted.
                  </p>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-3">
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {questions.map((q, idx) => (
                    <div key={q.id} className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#788378] w-5 shrink-0">
                        {idx + 1}.
                      </span>
                      <Input
                        value={q.label}
                        onChange={(e) =>
                          setQuestions((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, label: e.target.value } : item
                            )
                          )
                        }
                        className="flex-1 h-9 text-xs"
                      />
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
                  ))}
                </div>
                <div className="flex gap-2 pt-2 border-t border-[#E5EBE5]">
                  <Input
                    placeholder="Add your own daily journal question..."
                    value={newQuestionText}
                    onChange={(e) => setNewQuestionText(e.target.value)}
                    className="flex-1 h-9 text-xs"
                  />
                  <Button type="button" variant="secondary" size="sm" onClick={addQuestion}>
                    <Plus className="h-3.5 w-3.5" /> Add
                  </Button>
                </div>
              </div>
            )}

            {step === 5 && (
              <div className="space-y-2.5">
                {[
                  { key: "in_app_enabled", label: "In-app notification center" },
                  { key: "wake_reminder", label: "Wake-up / morning reminder" },
                  { key: "learning_reminder", label: "Study / learning reminders" },
                  { key: "meal_reminders", label: "Meal timing alerts" },
                  { key: "exercise_reminder", label: "Exercise reminder" },
                  { key: "meditation_reminder", label: "Meditation reminder" },
                  { key: "sleep_reminder", label: "Sleep cutoff reminder" },
                ].map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] px-3.5 py-2.5"
                  >
                    <span className="text-xs sm:text-sm font-medium text-[#202820]">{item.label}</span>
                    <Switch
                      checked={form[item.key as keyof typeof form] as boolean}
                      onCheckedChange={(v) => update(item.key as keyof typeof form, v)}
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#E5EBE5]">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                disabled={step === 1 || saving}
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
              {step < STEPS.length ? (
                <Button type="button" onClick={() => setStep((s) => Math.min(STEPS.length, s + 1))}>
                  Next
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button type="button" onClick={handleFinish} disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {saving ? "Saving your plan..." : "Launch My Tracker"}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

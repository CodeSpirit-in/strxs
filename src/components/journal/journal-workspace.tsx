"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Lock, NotebookPen, Save, Settings } from "lucide-react";
import { toast } from "sonner";
import { saveJournalEntryAction, saveReviewReflectionAction } from "@/actions/journal";
import { formatDateDisplay } from "@/lib/date";
import { formatMinutesCompact } from "@/lib/utils";
import type { CommitmentStatus, DailyReview, JournalEntry, JournalQuestion } from "@/types/database";
import { PageTabsBar } from "@/components/shared/page-tabs";
import { EmptyState } from "@/components/shared/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

function getInitialAnswers(questions: JournalQuestion[], entry: JournalEntry | null): Record<string, string> {
  const saved = entry?.custom_answers ?? {};
  const map: Record<string, string> = { ...saved };
  // Backwards compatibility with legacy columns
  if (!map.achieved && entry?.achieved) map.achieved = entry.achieved;
  if (!map.failed && entry?.failed_to_complete) map.failed = entry.failed_to_complete;
  if (!map.learned && entry?.learned) map.learned = entry.learned;
  if (!map.distracted && entry?.distracted_by) map.distracted = entry.distracted_by;
  if (!map.improve && entry?.improve_tomorrow) map.improve = entry.improve_tomorrow;
  for (const q of questions) {
    if (map[q.id] === undefined) map[q.id] = "";
  }
  return map;
}

export function JournalWorkspace({
  initialTab,
  selectedDate,
  todayStr,
  weekRange,
  questions,
  initialEntry,
  history,
  initialWeeklyReview,
  weeklyTotals,
  habitBreakdown,
  journalHighlights,
  weeklyConsistency,
}: {
  initialTab: string;
  selectedDate: string;
  todayStr: string;
  weekRange: { start: string; end: string };
  questions: JournalQuestion[];
  initialEntry: JournalEntry | null;
  history: JournalEntry[];
  initialWeeklyReview: DailyReview | null;
  weeklyTotals: {
    totalTasks: number;
    completedTasks: number;
    missedTasks: number;
    learningMinutes: number;
    dsaSolved: number;
    meditationMinutes: number;
    exerciseMinutes: number;
  };
  habitBreakdown: Array<{ name: string; code: string; rate: number; completed: number; total: number }>;
  journalHighlights: Array<{ entry_date: string; achieved: string; learned: string; mood_rating: number | null }>;
  weeklyConsistency: number;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [answers, setAnswers] = useState<Record<string, string>>(() =>
    getInitialAnswers(questions, initialEntry)
  );
  const [mood, setMood] = useState<number>(initialEntry?.mood_rating ?? 4);
  const [energy, setEnergy] = useState<number>(initialEntry?.energy_rating ?? 4);
  const [savingJournal, setSavingJournal] = useState(false);

  const [weeklyReflection, setWeeklyReflection] = useState(initialWeeklyReview?.reflection ?? "");
  const [commitmentStatus, setCommitmentStatus] = useState<CommitmentStatus>(
    initialWeeklyReview?.commitment_status ?? "committed"
  );
  const [savingWeekly, setSavingWeekly] = useState(false);

  async function handleSaveJournal(e: React.FormEvent) {
    e.preventDefault();
    for (const q of questions) {
      if (q.required && !(answers[q.id] ?? "").trim()) {
        toast.error(`Please answer: "${q.label}"`);
        return;
      }
    }
    setSavingJournal(true);
    try {
      const res = await saveJournalEntryAction({
        entry_date: selectedDate,
        achieved: answers.achieved ?? "",
        failed_to_complete: answers.failed ?? "",
        learned: answers.learned ?? "",
        distracted_by: answers.distracted ?? "",
        improve_tomorrow: answers.improve ?? "",
        custom_answers: answers,
        mood_rating: mood,
        energy_rating: energy,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      router.refresh();
    } finally {
      setSavingJournal(false);
    }
  }

  async function handleSaveWeekly(e: React.FormEvent) {
    e.preventDefault();
    setSavingWeekly(true);
    try {
      const res = await saveReviewReflectionAction({
        review_type: "weekly",
        period_start: weekRange.start,
        period_end: weekRange.end,
        commitment_status: commitmentStatus,
        total_tasks: weeklyTotals.totalTasks,
        completed_tasks: weeklyTotals.completedTasks,
        missed_tasks: weeklyTotals.missedTasks,
        skipped_tasks: 0,
        learning_minutes: weeklyTotals.learningMinutes,
        dsa_solved_count: weeklyTotals.dsaSolved,
        meditation_minutes: weeklyTotals.meditationMinutes,
        exercise_minutes: weeklyTotals.exerciseMinutes,
        reflection: weeklyReflection,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      router.refresh();
    } finally {
      setSavingWeekly(false);
    }
  }

  const bestHabit = habitBreakdown[0] ?? null;
  const weakestHabit = habitBreakdown.length > 1 ? habitBreakdown[habitBreakdown.length - 1] : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#202820] flex items-center gap-2">
            Journal &amp; Weekly Review
            <Lock className="h-4 w-4 text-[#4F9D69]" />
          </h1>
          <p className="text-xs sm:text-sm text-[#788378]">
            Private reflections with your own customizable questions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/settings?tab=plan">
              <Settings className="h-3.5 w-3.5" />
              Edit Questions
            </Link>
          </Button>
          <Input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && router.push(`/journal?date=${e.target.value}&tab=daily`)}
            className="h-8 w-auto text-xs"
            aria-label="Journal date"
          />
        </div>
      </div>

      <PageTabsBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        tabs={[
          { id: "daily", label: "Daily Journal" },
          { id: "weekly", label: "Weekly Review" },
          { id: "history", label: "Past Entries", badge: history.length },
        ]}
      />

      {activeTab === "daily" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{formatDateDisplay(selectedDate)}</CardTitle>
            <CardDescription>
              {selectedDate === todayStr
                ? `Answering your ${questions.length} personalized reflection prompt(s).`
                : "Editing a previous journal entry."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveJournal} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Mood rating (1–5)</Label>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setMood(n)}
                        className={`flex-1 h-10 rounded-xl border text-sm font-semibold cursor-pointer ${
                          mood === n
                            ? "border-[#4F9D69] bg-[#EAF5EC] text-[#347A4D]"
                            : "border-[#E5EBE5] bg-white text-[#586458]"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Energy rating (1–5)</Label>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setEnergy(n)}
                        className={`flex-1 h-10 rounded-xl border text-sm font-semibold cursor-pointer ${
                          energy === n
                            ? "border-[#4F9D69] bg-[#EAF5EC] text-[#347A4D]"
                            : "border-[#E5EBE5] bg-white text-[#586458]"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {questions.map((q, idx) => (
                <div key={q.id} className="space-y-1.5">
                  <Label htmlFor={`jq_${q.id}`}>
                    {idx + 1}. {q.label}
                    {q.required ? <span className="text-[#B84A4A] ml-1">*</span> : null}
                  </Label>
                  <Textarea
                    id={`jq_${q.id}`}
                    value={answers[q.id] ?? ""}
                    onChange={(e) =>
                      setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    placeholder={q.placeholder || "Write your thoughts..."}
                    className="min-h-[76px]"
                  />
                </div>
              ))}

              <Button type="submit" disabled={savingJournal} size="lg">
                {savingJournal ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Private Journal
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {activeTab === "weekly" && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Weekly Summary ({weekRange.start} to {weekRange.end})
              </CardTitle>
              <CardDescription>Auto-prepared from your actual last 7 days of activity.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-center">
              {[
                { label: "Completed", val: weeklyTotals.completedTasks },
                { label: "Missed", val: weeklyTotals.missedTasks },
                { label: "Consistency", val: `${weeklyConsistency}%` },
                { label: "Learning", val: formatMinutesCompact(weeklyTotals.learningMinutes) },
                { label: "DSA Solved", val: weeklyTotals.dsaSolved },
                { label: "Meditation", val: formatMinutesCompact(weeklyTotals.meditationMinutes) },
              ].map((item) => (
                <div key={item.label} className="rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] p-3">
                  <p className="text-[11px] text-[#788378]">{item.label}</p>
                  <p className="mt-1 text-lg font-bold text-[#202820] tabular-nums">{item.val}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Habit Highlights</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="rounded-xl border border-[#DCEADF] bg-[#EAF5EC]/70 p-3.5">
                  <p className="text-[#347A4D] font-medium">Best-performing category</p>
                  <p className="mt-1 text-sm font-bold text-[#202820]">
                    {bestHabit ? `${bestHabit.code} (${bestHabit.rate}%)` : "No data yet"}
                  </p>
                </div>
                <div className="rounded-xl border border-[#f2e2bf] bg-[#FDF6E7] p-3.5">
                  <p className="text-[#9A6416] font-medium">Needs most attention</p>
                  <p className="mt-1 text-sm font-bold text-[#202820]">
                    {weakestHabit ? `${weakestHabit.code} (${weakestHabit.rate}%)` : "No data yet"}
                  </p>
                </div>
                <div className="space-y-2 pt-1">
                  <p className="font-semibold text-[#202820]">Journal highlights</p>
                  {journalHighlights.length === 0 ? (
                    <p className="text-[#788378]">Write daily journal entries to see highlights here.</p>
                  ) : (
                    journalHighlights.slice(0, 3).map((j) => (
                      <div key={j.entry_date} className="rounded-lg border border-[#E5EBE5] p-2.5">
                        <p className="text-[10px] font-semibold text-[#4F9D69]">{j.entry_date}</p>
                        <p className="text-[#455045] mt-0.5 line-clamp-2">
                          {j.achieved || j.learned || "No text recorded."}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Your Weekly Reflection</CardTitle>
                <CardDescription>Saved safely to daily_reviews.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveWeekly} className="space-y-3.5">
                  <div className="space-y-1.5">
                    <Label>Weekly commitment status</Label>
                    <div className="grid grid-cols-3 gap-2">
                      {(["committed", "partial", "missed"] as CommitmentStatus[]).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setCommitmentStatus(st)}
                          className={`rounded-xl border py-2 text-xs font-medium capitalize cursor-pointer ${
                            commitmentStatus === st
                              ? "border-[#4F9D69] bg-[#EAF5EC] text-[#347A4D] font-semibold"
                              : "border-[#E5EBE5] bg-white text-[#586458]"
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                  <Textarea
                    value={weeklyReflection}
                    onChange={(e) => setWeeklyReflection(e.target.value)}
                    placeholder="What patterns did you notice this week? What is your #1 priority next week?"
                    className="min-h-[140px]"
                  />
                  <Button type="submit" disabled={savingWeekly} className="w-full">
                    {savingWeekly ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    Save Weekly Review
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {activeTab === "history" && (
        <div className="space-y-3">
          {history.length === 0 ? (
            <EmptyState
              icon={<NotebookPen className="h-5 w-5" />}
              title="No journal entries yet"
              description="Complete your first daily reflection in the Daily Journal tab."
            />
          ) : (
            history.map((entry) => {
              const customEntries = Object.entries(entry.custom_answers ?? {}).filter(([, v]) =>
                String(v ?? "").trim()
              );
              return (
                <Card key={entry.id}>
                  <CardContent className="p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#202820]">
                          {formatDateDisplay(entry.entry_date)}
                        </span>
                        {entry.mood_rating && <Badge>Mood {entry.mood_rating}/5</Badge>}
                        {entry.energy_rating && (
                          <Badge variant="outline">Energy {entry.energy_rating}/5</Badge>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          router.push(`/journal?date=${entry.entry_date}&tab=daily`);
                          setActiveTab("daily");
                        }}
                      >
                        Edit
                      </Button>
                    </div>
                    {customEntries.length > 0 ? (
                      customEntries.slice(0, 3).map(([qId, val]) => {
                        const qLabel = questions.find((q) => q.id === qId)?.label ?? qId;
                        return (
                          <p key={qId} className="text-xs text-[#3b463b]">
                            <strong className="text-[#202820]">{qLabel}:</strong> {val}
                          </p>
                        );
                      })
                    ) : (
                      <>
                        {entry.achieved && (
                          <p className="text-xs text-[#3b463b]">
                            <strong className="text-[#202820]">Achieved:</strong> {entry.achieved}
                          </p>
                        )}
                        {entry.learned && (
                          <p className="text-xs text-[#3b463b]">
                            <strong className="text-[#202820]">Learned:</strong> {entry.learned}
                          </p>
                        )}
                      </>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

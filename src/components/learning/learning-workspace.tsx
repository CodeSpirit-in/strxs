"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Brain,
  Code2,
  ExternalLink,
  Loader2,
  Plus,
  Terminal,
  Trash2,
  Wind,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteDsaProblemAction,
  deleteLearningLogAction,
  saveDsaProblemAction,
  saveLearningLogAction,
} from "@/actions/learning";
import { DSA_PLATFORMS, DSA_TOPICS, FULLSTACK_TOPICS } from "@/lib/defaults";
import { formatMinutesCompact } from "@/lib/utils";
import type {
  DifficultyLevel,
  DsaProblem,
  DsaStatus,
  FocusSession,
  LearningLog,
  Profile,
  TaskCategory,
  TaskOccurrence,
} from "@/types/database";
import { PageTabsBar } from "@/components/shared/page-tabs";
import { EmptyState } from "@/components/shared/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { FocusTimerPanel } from "./focus-timer";

export function LearningWorkspace({
  initialTab,
  todayStr,
  profile,
  todayOccurrences,
  learningLogs,
  dsaProblems,
  recentSessions,
  activeSession,
  learningCategories,
}: {
  initialTab: string;
  todayStr: string;
  profile: Profile;
  todayOccurrences: TaskOccurrence[];
  learningLogs: LearningLog[];
  dsaProblems: DsaProblem[];
  recentSessions: FocusSession[];
  activeSession: FocusSession | null;
  learningCategories: TaskCategory[];
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState(initialTab);

  // Learning log form state
  const [logTrack, setLogTrack] = useState("S1");
  const [logDate, setLogDate] = useState(todayStr);
  const [logTopic, setLogTopic] = useState("");
  const [logConcepts, setLogConcepts] = useState("");
  const [logDifficulty, setLogDifficulty] = useState<string>("medium");
  const [logDuration, setLogDuration] = useState(60);
  const [logResources, setLogResources] = useState("");
  const [logNotes, setLogNotes] = useState("");
  const [savingLog, setSavingLog] = useState(false);

  // DSA form state
  const [dsaName, setDsaName] = useState("");
  const [dsaPlatform, setDsaPlatform] = useState("LeetCode");
  const [dsaTopic, setDsaTopic] = useState("Arrays");
  const [dsaDifficulty, setDsaDifficulty] = useState<DifficultyLevel>("medium");
  const [dsaStatus, setDsaStatus] = useState<DsaStatus>("solved");
  const [dsaUrl, setDsaUrl] = useState("");
  const [dsaTime, setDsaTime] = useState(30);
  const [dsaDate, setDsaDate] = useState(todayStr);
  const [dsaNotes, setDsaNotes] = useState("");
  const [savingDsa, setSavingDsa] = useState(false);

  // Meditation quick log
  const [medDuration, setMedDuration] = useState(profile.daily_meditation_morning_minutes || 5);
  const [medSlot, setMedSlot] = useState<"morning" | "night">("morning");
  const [savingMed, setSavingMed] = useState(false);

  // Today aggregates
  const todayLogs = learningLogs.filter((l) => l.log_date === todayStr);
  const todaySessions = recentSessions.filter((s) => s.session_date === todayStr);
  const s4Mins =
    dsaProblems
      .filter((p) => p.solved_date === todayStr)
      .reduce((a, b) => a + b.time_spent_minutes, 0) +
    todaySessions
      .filter((s) => s.session_type === "dsa")
      .reduce((a, b) => a + Math.round(b.accumulated_seconds / 60), 0);

  const morningMedMins = todayLogs
    .filter((l) => l.track_code === "S5" && l.session_slot === "morning")
    .reduce((a, b) => a + b.duration_minutes, 0);
  const nightMedMins = todayLogs
    .filter((l) => l.track_code === "S5" && l.session_slot === "night")
    .reduce((a, b) => a + b.duration_minutes, 0);

  const dynamicTracks = learningCategories.map((cat) => {
    const isMed = cat.group_type === "meditation" || cat.code === "S5";
    const isDsaPractice = cat.code === "S4";
    const actual = isDsaPractice
      ? s4Mins
      : isMed
        ? todayLogs
            .filter((l) => l.track_code === cat.code || l.track_code === "S5")
            .reduce((a, b) => a + b.duration_minutes, 0)
        : todayLogs
            .filter((l) => l.track_code === cat.code)
            .reduce((a, b) => a + b.duration_minutes, 0);
    const icon = isMed ? Wind : isDsaPractice ? Terminal : cat.code === "S3" ? Brain : cat.code === "S1" ? Code2 : BookOpen;
    return { code: cat.code, label: cat.name, icon, actual, target: cat.daily_target_minutes };
  });

  const tracks = dynamicTracks;

  async function handleSaveLog(e: React.FormEvent) {
    e.preventDefault();
    if (!logTopic.trim()) {
      toast.error("Please enter a topic.");
      return;
    }
    setSavingLog(true);
    try {
      const resources = logResources
        .split(",")
        .map((r) => r.trim())
        .filter(Boolean);
      const res = await saveLearningLogAction({
        log_date: logDate,
        track_code: logTrack,
        topic: logTopic.trim(),
        concepts_studied: logConcepts.trim(),
        difficulty: logTrack === "S3" ? logDifficulty : null,
        resources,
        duration_minutes: logDuration,
        session_slot: "general",
        notes: logNotes.trim(),
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setLogTopic("");
      setLogConcepts("");
      setLogResources("");
      setLogNotes("");
      router.refresh();
    } finally {
      setSavingLog(false);
    }
  }

  async function handleSaveDsa(e: React.FormEvent) {
    e.preventDefault();
    if (!dsaName.trim()) {
      toast.error("Enter the problem name.");
      return;
    }
    setSavingDsa(true);
    try {
      const res = await saveDsaProblemAction({
        solved_date: dsaDate,
        problem_name: dsaName.trim(),
        platform: dsaPlatform,
        topic: dsaTopic,
        difficulty: dsaDifficulty,
        status: dsaStatus,
        problem_url: dsaUrl.trim(),
        time_spent_minutes: dsaTime,
        notes: dsaNotes.trim(),
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setDsaName("");
      setDsaUrl("");
      setDsaNotes("");
      router.refresh();
    } finally {
      setSavingDsa(false);
    }
  }

  async function handleSaveMeditation() {
    setSavingMed(true);
    try {
      const res = await saveLearningLogAction({
        log_date: todayStr,
        track_code: "S5",
        topic: medSlot === "morning" ? "Morning Meditation" : "Night Meditation",
        duration_minutes: medDuration,
        session_slot: medSlot,
        resources: [],
        notes: `Logged ${medDuration}m ${medSlot} mindfulness session`,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(`${medSlot === "morning" ? "Morning" : "Night"} meditation logged!`);
      router.refresh();
    } finally {
      setSavingMed(false);
    }
  }

  const solvedCount = dsaProblems.filter((p) => p.status === "solved").length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#202820]">
          Learning &amp; Focus (S1–S5)
        </h1>
        <p className="text-xs sm:text-sm text-[#788378]">
          Track Full Stack development, tech notes, DSA concepts, problem solving, meditation, and
          deep focus sessions.
        </p>
      </div>

      <PageTabsBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        tabs={[
          { id: "overview", label: "S1–S5 Overview" },
          { id: "timer", label: "Focus Timer", badge: activeSession ? "Live" : undefined },
          { id: "logs", label: "Learning Log", badge: learningLogs.length },
          { id: "dsa", label: "DSA Practice", badge: solvedCount },
          { id: "meditation", label: "Meditation" },
        ]}
      />

      {activeTab === "overview" && (
        tracks.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-5 w-5" />}
            title="No learning tracks configured yet"
            description="Add your own learning or skill categories in Settings → Task Categories (or log directly in Learning Log & Focus Timer)."
            action={
              <Button size="sm" onClick={() => setActiveTab("logs")}>
                <Plus className="h-4 w-4" /> Log Study Session
              </Button>
            }
          />
        ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {tracks.map((t) => {
            const Icon = t.icon;
            const pct = t.target > 0 ? Math.min(100, Math.round((t.actual / t.target) * 100)) : 0;
            return (
              <Card key={t.code}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <Badge variant="outline">{t.code}</Badge>
                      <h3 className="mt-1.5 text-sm font-semibold text-[#202820]">{t.label}</h3>
                    </div>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF5EC] text-[#347A4D]">
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-baseline justify-between text-xs mb-1.5 tabular-nums">
                      <span className="font-semibold text-[#202820]">
                        {formatMinutesCompact(t.actual)} today
                      </span>
                      <span className="text-[#788378]">Target {formatMinutesCompact(t.target)}</span>
                    </div>
                    <Progress value={pct} />
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      if (t.code === "S4") setActiveTab("dsa");
                      else if (t.code === "S5") setActiveTab("meditation");
                      else {
                        setLogTrack(t.code);
                        setLogDuration(t.target || 30);
                        setActiveTab("logs");
                      }
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" /> Log {t.code}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
        )
      )}

      {activeTab === "timer" && (
        <FocusTimerPanel
          initialActiveSession={activeSession}
          todayOccurrences={todayOccurrences}
          recentSessions={recentSessions}
          defaultTargetMinutes={profile.daily_fullstack_minutes || 60}
        />
      )}

      {activeTab === "logs" && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">Log Study Session</CardTitle>
              <CardDescription>Record S1 Full Stack, S2 Tech Knowledge, or S3 DSA Concepts.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveLog} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="log_track">Track</Label>
                    <select
                      id="log_track"
                      value={logTrack}
                      onChange={(e) => setLogTrack(e.target.value)}
                      className="flex h-10 w-full rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm"
                    >
                      {learningCategories.length > 0 ? (
                        learningCategories.map((c) => (
                          <option key={c.id} value={c.code}>
                            {c.code} – {c.name}
                          </option>
                        ))
                      ) : (
                        <>
                          <option value="S1">S1 – Primary Skill</option>
                          <option value="S2">S2 – Knowledge / Reading</option>
                          <option value="S3">S3 – Deep Concepts</option>
                        </>
                      )}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="log_date">Date</Label>
                    <Input
                      id="log_date"
                      type="date"
                      value={logDate}
                      onChange={(e) => setLogDate(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="log_topic">Topic studied</Label>
                  <Input
                    id="log_topic"
                    list="fullstack-topics"
                    placeholder="e.g., Next.js App Router, Graph BFS..."
                    value={logTopic}
                    onChange={(e) => setLogTopic(e.target.value)}
                  />
                  <datalist id="fullstack-topics">
                    {[...FULLSTACK_TOPICS, ...DSA_TOPICS].map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="log_dur">Minutes spent</Label>
                    <Input
                      id="log_dur"
                      type="number"
                      min={1}
                      max={600}
                      value={logDuration}
                      onChange={(e) => setLogDuration(Number(e.target.value))}
                    />
                  </div>
                  {logTrack === "S3" && (
                    <div className="space-y-1.5">
                      <Label htmlFor="log_diff">Difficulty</Label>
                      <select
                        id="log_diff"
                        value={logDifficulty}
                        onChange={(e) => setLogDifficulty(e.target.value)}
                        className="flex h-10 w-full rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm"
                      >
                        <option value="easy">Easy</option>
                        <option value="medium">Medium</option>
                        <option value="hard">Hard</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="log_concepts">Concepts / What you learned</Label>
                  <Textarea
                    id="log_concepts"
                    placeholder="Key takeaways, patterns, or concepts mastered..."
                    value={logConcepts}
                    onChange={(e) => setLogConcepts(e.target.value)}
                    className="min-h-[68px]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="log_res">Resources (comma-separated links/titles)</Label>
                  <Input
                    id="log_res"
                    placeholder="React Docs, YouTube lecture..."
                    value={logResources}
                    onChange={(e) => setLogResources(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="log_notes">Extra notes</Label>
                  <Textarea
                    id="log_notes"
                    placeholder="Anything to revise later..."
                    value={logNotes}
                    onChange={(e) => setLogNotes(e.target.value)}
                    className="min-h-[60px]"
                  />
                </div>

                <Button type="submit" className="w-full" disabled={savingLog}>
                  {savingLog ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Save Learning Log
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle className="text-base">Recent Learning History</CardTitle>
              <CardDescription>{learningLogs.length} saved entries</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5 max-h-[600px] overflow-y-auto">
              {learningLogs.length === 0 ? (
                <EmptyState
                  icon={<BookOpen className="h-5 w-5" />}
                  title="No study logs yet"
                  description="Record your first S1, S2, or S3 learning session using the form."
                />
              ) : (
                learningLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] p-3.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge>{log.track_code}</Badge>
                          <p className="text-sm font-semibold text-[#202820]">{log.topic}</p>
                          {log.difficulty && (
                            <Badge variant="outline" className="capitalize">
                              {log.difficulty}
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 text-[11px] text-[#788378] tabular-nums">
                          {log.log_date} · {formatMinutesCompact(log.duration_minutes)}
                          {log.session_slot && log.session_slot !== "general"
                            ? ` · ${log.session_slot}`
                            : ""}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="iconSm"
                        onClick={async () => {
                          const res = await deleteLearningLogAction(log.id);
                          if (res.ok) {
                            toast.success("Entry deleted.");
                            router.refresh();
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[#B84A4A]" />
                      </Button>
                    </div>
                    {log.concepts_studied && (
                      <p className="text-xs text-[#455045] leading-relaxed">{log.concepts_studied}</p>
                    )}
                    {log.notes && <p className="text-xs text-[#667266]">{log.notes}</p>}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "dsa" && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">Log DSA Problem (S4)</CardTitle>
              <CardDescription>Track problems solved, platform, topic, and URL.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveDsa} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="dsa_name">Problem name</Label>
                  <Input
                    id="dsa_name"
                    placeholder="e.g., Two Sum, LRU Cache"
                    value={dsaName}
                    onChange={(e) => setDsaName(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="dsa_platform">Platform</Label>
                    <select
                      id="dsa_platform"
                      value={dsaPlatform}
                      onChange={(e) => setDsaPlatform(e.target.value)}
                      className="flex h-10 w-full rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm"
                    >
                      {DSA_PLATFORMS.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="dsa_topic">Topic</Label>
                    <select
                      id="dsa_topic"
                      value={dsaTopic}
                      onChange={(e) => setDsaTopic(e.target.value)}
                      className="flex h-10 w-full rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm"
                    >
                      {DSA_TOPICS.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="dsa_diff">Difficulty</Label>
                    <select
                      id="dsa_diff"
                      value={dsaDifficulty}
                      onChange={(e) => setDsaDifficulty(e.target.value as DifficultyLevel)}
                      className="flex h-10 w-full rounded-xl border border-[#E5EBE5] bg-white px-2.5 text-sm"
                    >
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="dsa_status">Status</Label>
                    <select
                      id="dsa_status"
                      value={dsaStatus}
                      onChange={(e) => setDsaStatus(e.target.value as DsaStatus)}
                      className="flex h-10 w-full rounded-xl border border-[#E5EBE5] bg-white px-2.5 text-sm"
                    >
                      <option value="solved">Solved</option>
                      <option value="attempted">Attempted</option>
                      <option value="revisit">Revisit</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="dsa_time">Minutes</Label>
                    <Input
                      id="dsa_time"
                      type="number"
                      min={0}
                      max={300}
                      value={dsaTime}
                      onChange={(e) => setDsaTime(Number(e.target.value))}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="dsa_date">Date</Label>
                    <Input
                      id="dsa_date"
                      type="date"
                      value={dsaDate}
                      onChange={(e) => setDsaDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="dsa_url">Problem URL</Label>
                    <Input
                      id="dsa_url"
                      type="url"
                      placeholder="https://leetcode.com/..."
                      value={dsaUrl}
                      onChange={(e) => setDsaUrl(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dsa_notes">Approach / Complexity notes</Label>
                  <Textarea
                    id="dsa_notes"
                    placeholder="O(n) hashmap approach, edge cases..."
                    value={dsaNotes}
                    onChange={(e) => setDsaNotes(e.target.value)}
                    className="min-h-[60px]"
                  />
                </div>
                <Button type="submit" className="w-full" disabled={savingDsa}>
                  {savingDsa ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Save DSA Problem
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle className="text-base">Problem Log ({solvedCount} solved)</CardTitle>
              <CardDescription>All saved problems from your Supabase tracker.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5 max-h-[600px] overflow-y-auto">
              {dsaProblems.length === 0 ? (
                <EmptyState
                  icon={<Terminal className="h-5 w-5" />}
                  title="No DSA problems logged yet"
                  description="Track your daily problem-solving consistency with platform and topic tags."
                />
              ) : (
                dsaProblems.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] p-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-[#202820]">{p.problem_name}</span>
                        {p.problem_url && (
                          <a
                            href={p.problem_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#4F9D69] hover:text-[#347A4D]"
                            aria-label="Open problem link"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge variant={p.status === "solved" ? "default" : p.status === "revisit" ? "warning" : "neutral"}>
                          {p.status}
                        </Badge>
                        <Badge variant="outline" className="capitalize">{p.difficulty}</Badge>
                        <Badge variant="outline">{p.platform}</Badge>
                        <Badge variant="outline">{p.topic}</Badge>
                      </div>
                      <p className="mt-1 text-[11px] text-[#788378] tabular-nums">
                        {p.solved_date} · {formatMinutesCompact(p.time_spent_minutes)}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="iconSm"
                      onClick={async () => {
                        const res = await deleteDsaProblemAction(p.id);
                        if (res.ok) {
                          toast.success("Problem removed.");
                          router.refresh();
                        }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[#B84A4A]" />
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "meditation" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Wind className="h-4 w-4 text-[#4F9D69]" />
                Log Meditation Session (S5)
              </CardTitle>
              <CardDescription>
                Morning and night sessions are tracked separately.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {(["morning", "night"] as const).map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => {
                      setMedSlot(slot);
                      setMedDuration(
                        slot === "morning"
                          ? profile.daily_meditation_morning_minutes || 5
                          : profile.daily_meditation_night_minutes || 5
                      );
                    }}
                    className={`rounded-xl border px-3 py-3 text-sm font-medium capitalize cursor-pointer ${
                      medSlot === slot
                        ? "border-[#4F9D69] bg-[#EAF5EC] text-[#347A4D] font-semibold"
                        : "border-[#E5EBE5] bg-white text-[#586458]"
                    }`}
                  >
                    {slot} session
                  </button>
                ))}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="med_min">Duration (minutes)</Label>
                <Input
                  id="med_min"
                  type="number"
                  min={1}
                  max={180}
                  value={medDuration}
                  onChange={(e) => setMedDuration(Number(e.target.value))}
                />
              </div>
              <Button onClick={handleSaveMeditation} disabled={savingMed} className="w-full">
                {savingMed ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Complete {medSlot === "morning" ? "Morning" : "Night"} Meditation
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Today&apos;s Meditation Progress</CardTitle>
              <CardDescription>
                Daily goal: {profile.daily_meditation_morning_minutes}m morning +{" "}
                {profile.daily_meditation_night_minutes}m night
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] p-4 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">Morning Session</span>
                  <span className="font-semibold text-[#347A4D] tabular-nums">
                    {morningMedMins} / {profile.daily_meditation_morning_minutes}m
                  </span>
                </div>
                <Progress
                  value={
                    profile.daily_meditation_morning_minutes > 0
                      ? Math.min(100, (morningMedMins / profile.daily_meditation_morning_minutes) * 100)
                      : 0
                  }
                />
              </div>
              <div className="rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] p-4 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">Night Session</span>
                  <span className="font-semibold text-[#347A4D] tabular-nums">
                    {nightMedMins} / {profile.daily_meditation_night_minutes}m
                  </span>
                </div>
                <Progress
                  value={
                    profile.daily_meditation_night_minutes > 0
                      ? Math.min(100, (nightMedMins / profile.daily_meditation_night_minutes) * 100)
                      : 0
                  }
                />
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

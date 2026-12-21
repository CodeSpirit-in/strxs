"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Pause, Play, RotateCcw, Square, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import {
  abandonFocusSessionAction,
  completeFocusSessionAction,
  pauseFocusSessionAction,
  resumeFocusSessionAction,
  startFocusSessionAction,
} from "@/actions/learning";
import { formatSecondsClock, formatMinutesCompact } from "@/lib/utils";
import { loadAlarmPreferences, playSelectedAlarm, stopAlarm } from "@/lib/alarm-sounds";
import type { FocusSession, SessionType, TaskOccurrence } from "@/types/database";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";

const HEARTBEAT_KEY = "cm90_timer_heartbeat";

function generateKey() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function FocusTimerPanel({
  initialActiveSession,
  todayOccurrences,
  recentSessions,
  defaultTargetMinutes,
}: {
  initialActiveSession: FocusSession | null;
  todayOccurrences: TaskOccurrence[];
  recentSessions: FocusSession[];
  defaultTargetMinutes: number;
}) {
  const router = useRouter();
  const [session, setSession] = useState<FocusSession | null>(initialActiveSession);
  const [title, setTitle] = useState(initialActiveSession?.title ?? "Full Stack Development");
  const [sessionType, setSessionType] = useState<SessionType>(
    initialActiveSession?.session_type ?? "study"
  );
  const [targetMinutes, setTargetMinutes] = useState(
    initialActiveSession
      ? Math.max(1, Math.round(initialActiveSession.target_seconds / 60))
      : defaultTargetMinutes || 60
  );
  const [selectedOccId, setSelectedOccId] = useState<string>(
    initialActiveSession?.occurrence_id ?? ""
  );
  const [notes, setNotes] = useState("");
  const [markComplete, setMarkComplete] = useState(true);
  const [elapsedSeconds, setElapsedSeconds] = useState(
    initialActiveSession?.accumulated_seconds ?? 0
  );
  const [busy, setBusy] = useState(false);
  const [recoveredWarning, setRecoveredWarning] = useState(false);
  const clientKeyRef = useRef<string>(generateKey());
  const sessionStartTickRef = useRef<number>(0);
  const baseSecondsRef = useRef<number>(initialActiveSession?.accumulated_seconds ?? 0);
  const alarmFiredForSessionRef = useRef<string | null>(null);

  // Crash/close recovery: avoid counting long closed-browser idle gaps as active study time
  useEffect(() => {
    if (!initialActiveSession || initialActiveSession.status !== "running") return;

    let cancelled = false;
    const now = Date.now();
    const rawHb = typeof window !== "undefined" ? window.localStorage.getItem(HEARTBEAT_KEY) : null;

    if (rawHb) {
      try {
        const hb = JSON.parse(rawHb) as { sessionId: string; ts: number; elapsed: number };
        if (hb.sessionId === initialActiveSession.id) {
          const gapSec = Math.floor((now - hb.ts) / 1000);
          if (gapSec <= 180) {
            const recoveredElapsed = Math.max(
              initialActiveSession.accumulated_seconds,
              hb.elapsed + Math.max(0, gapSec)
            );
            baseSecondsRef.current = recoveredElapsed;
            sessionStartTickRef.current = now;
            return;
          }
          const pausedAt = Math.max(initialActiveSession.accumulated_seconds, hb.elapsed);
          baseSecondsRef.current = pausedAt;
          pauseFocusSessionAction({
            session_id: initialActiveSession.id,
            accumulated_seconds: pausedAt,
          }).then((res) => {
            if (!cancelled && res.ok && res.data) {
              setRecoveredWarning(true);
              setElapsedSeconds(pausedAt);
              setSession(res.data);
            }
          });
          return () => {
            cancelled = true;
          };
        }
      } catch {
        // Ignore corrupted heartbeat
      }
    }

    // No heartbeat stored (fresh device/browser): do NOT falsely add unknown inactive elapsed time!
    pauseFocusSessionAction({
      session_id: initialActiveSession.id,
      accumulated_seconds: initialActiveSession.accumulated_seconds,
    }).then((res) => {
      if (!cancelled && res.ok && res.data) {
        setRecoveredWarning(true);
        setElapsedSeconds(initialActiveSession.accumulated_seconds);
        setSession(res.data);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [initialActiveSession]);

  // Active tick interval + heartbeat
  useEffect(() => {
    if (!session || session.status !== "running") return;
    if (sessionStartTickRef.current === 0) {
      sessionStartTickRef.current = Date.now();
    }

    const timer = window.setInterval(() => {
      const delta = Math.floor((Date.now() - sessionStartTickRef.current) / 1000);
      const next = baseSecondsRef.current + Math.max(0, delta);
      setElapsedSeconds(next);

      // Ring user's selected/custom alarm once when focus target is reached
      if (
        next >= session.target_seconds &&
        alarmFiredForSessionRef.current !== session.id
      ) {
        alarmFiredForSessionRef.current = session.id;
        const ap = loadAlarmPreferences();
        if (ap.enabledForTimer) {
          void playSelectedAlarm({
            loop: true,
            maxDurationMs: 60_000,
            label: `Focus complete: ${session.title}`,
          });
          toast.success(`Target reached for "${session.title}"!`, {
            description: "Rings for up to 1 min until you tap Mute.",
            duration: 60_000,
            action: {
              label: "Mute",
              onClick: () => stopAlarm(),
            },
          });
        }
      }

      try {
        window.localStorage.setItem(
          HEARTBEAT_KEY,
          JSON.stringify({ sessionId: session.id, ts: Date.now(), elapsed: next })
        );
      } catch {
        // Ignore storage quota issues
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [session]);

  async function handleStart() {
    setBusy(true);
    setRecoveredWarning(false);
    try {
      const linkedOcc = todayOccurrences.find((o) => o.id === selectedOccId);
      const res = await startFocusSessionAction({
        client_session_key: clientKeyRef.current,
        title: title.trim() || linkedOcc?.title_snapshot || "Focus Session",
        session_type: sessionType,
        target_minutes: targetMinutes,
        task_id: linkedOcc?.task_id ?? null,
        occurrence_id: linkedOcc?.id ?? null,
      });
      if (!res.ok || !res.data) {
        toast.error(res.ok ? "Failed to start timer." : res.error);
        return;
      }
      baseSecondsRef.current = res.data.accumulated_seconds;
      sessionStartTickRef.current = Date.now();
      setElapsedSeconds(res.data.accumulated_seconds);
      setSession(res.data);
      window.localStorage.setItem(
        HEARTBEAT_KEY,
        JSON.stringify({ sessionId: res.data.id, ts: Date.now(), elapsed: res.data.accumulated_seconds })
      );
      toast.success("Focus timer started.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePause() {
    if (!session) return;
    setBusy(true);
    try {
      const res = await pauseFocusSessionAction({
        session_id: session.id,
        accumulated_seconds: elapsedSeconds,
      });
      if (!res.ok || !res.data) {
        toast.error(res.ok ? "Could not pause timer." : res.error);
        return;
      }
      baseSecondsRef.current = res.data.accumulated_seconds;
      setSession(res.data);
      toast.info("Timer paused.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResume() {
    if (!session) return;
    setBusy(true);
    setRecoveredWarning(false);
    try {
      const res = await resumeFocusSessionAction(session.id);
      if (!res.ok || !res.data) {
        toast.error(res.ok ? "Could not resume timer." : res.error);
        return;
      }
      baseSecondsRef.current = elapsedSeconds;
      sessionStartTickRef.current = Date.now();
      setSession(res.data);
      window.localStorage.setItem(
        HEARTBEAT_KEY,
        JSON.stringify({ sessionId: res.data.id, ts: Date.now(), elapsed: elapsedSeconds })
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleStopAndSave() {
    if (!session) return;
    stopAlarm();
    setBusy(true);
    try {
      const res = await completeFocusSessionAction({
        session_id: session.id,
        accumulated_seconds: Math.max(60, elapsedSeconds),
        notes,
        mark_occurrence_complete: Boolean(session.occurrence_id && markComplete),
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      window.localStorage.removeItem(HEARTBEAT_KEY);
      toast.success(res.message);
      setSession(null);
      setElapsedSeconds(0);
      baseSecondsRef.current = 0;
      setNotes("");
      setRecoveredWarning(false);
      clientKeyRef.current = generateKey();
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleAbandon() {
    if (!session) return;
    stopAlarm();
    setBusy(true);
    try {
      await abandonFocusSessionAction(session.id);
      window.localStorage.removeItem(HEARTBEAT_KEY);
      setSession(null);
      setElapsedSeconds(0);
      baseSecondsRef.current = 0;
      setRecoveredWarning(false);
      clientKeyRef.current = generateKey();
      toast.info("Session discarded.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const targetSec = session ? session.target_seconds : Math.max(60, targetMinutes * 60);
  const progressPct = Math.min(100, Math.round((elapsedSeconds / Math.max(1, targetSec)) * 100));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle>Focus Session Timer</CardTitle>
          <CardDescription>
            Every session saves safely to Supabase with duplicate prevention &amp; crash recovery.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {recoveredWarning && (
            <div className="flex items-start gap-2 rounded-xl border border-[#f2e2bf] bg-[#FDF6E7] p-3 text-xs text-[#7d5111]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#B7791F]" />
              <span>
                Session recovered and safely paused at your last confirmed active time so inactive
                browser-closed time is never falsely counted.
              </span>
            </div>
          )}

          {/* Clock Display */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#DCEADF] bg-[#F4FAF5] py-8 px-4 text-center">
            <p className="text-xs font-medium uppercase tracking-wider text-[#347A4D]">
              {session
                ? `${session.session_type} · ${session.status}`
                : "Ready to focus"}
            </p>
            <p className="mt-2 text-5xl sm:text-6xl font-bold tracking-tight text-[#202820] tabular-nums">
              {formatSecondsClock(elapsedSeconds)}
            </p>
            <p className="mt-2 text-xs text-[#667266] tabular-nums">
              Target: {formatMinutesCompact(targetSec / 60)} · {progressPct}% reached
            </p>
            <div className="mt-4 w-full max-w-xs">
              <Progress value={progressPct} />
            </div>
          </div>

          {!session ? (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="timer_title">Session label</Label>
                  <Input
                    id="timer_title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="What are you focusing on?"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="timer_type">Category</Label>
                  <select
                    id="timer_type"
                    value={sessionType}
                    onChange={(e) => setSessionType(e.target.value as SessionType)}
                    className="flex h-10 w-full rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm text-[#202820] focus:border-[#4F9D69] focus:outline-none"
                  >
                    <option value="study">Full Stack / Tech Study</option>
                    <option value="dsa">DSA Concepts / Practice</option>
                    <option value="meditation">Meditation</option>
                    <option value="exercise">Exercise</option>
                    <option value="focus">General Focus</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="timer_task">Link to today&apos;s task (optional)</Label>
                  <select
                    id="timer_task"
                    value={selectedOccId}
                    onChange={(e) => {
                      setSelectedOccId(e.target.value);
                      const found = todayOccurrences.find((o) => o.id === e.target.value);
                      if (found) {
                        setTitle(found.title_snapshot);
                        if (found.target_duration_minutes > 0) {
                          setTargetMinutes(found.target_duration_minutes);
                        }
                      }
                    }}
                    className="flex h-10 w-full rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm text-[#202820] focus:border-[#4F9D69] focus:outline-none"
                  >
                    <option value="">No linked task</option>
                    {todayOccurrences.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.title_snapshot}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="timer_target">Target duration (minutes)</Label>
                  <Input
                    id="timer_target"
                    type="number"
                    min={1}
                    max={480}
                    value={targetMinutes}
                    onChange={(e) => setTargetMinutes(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[5, 10, 25, 30, 45, 60].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTargetMinutes(m)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                      targetMinutes === m
                        ? "bg-[#EAF5EC] text-[#347A4D] font-semibold border border-[#4F9D69]"
                        : "border border-[#E5EBE5] bg-white text-[#586458] hover:bg-[#F7FAF7]"
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>

              <Button onClick={handleStart} disabled={busy} size="lg" className="w-full">
                <Play className="h-4 w-4" />
                Start Focus Session
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {session.status === "running" ? (
                  <Button variant="secondary" size="lg" onClick={handlePause} disabled={busy}>
                    <Pause className="h-4 w-4" />
                    Pause
                  </Button>
                ) : (
                  <Button size="lg" onClick={handleResume} disabled={busy}>
                    <Play className="h-4 w-4" />
                    Resume
                  </Button>
                )}
                <Button variant="default" size="lg" onClick={handleStopAndSave} disabled={busy}>
                  <Square className="h-4 w-4" />
                  Stop &amp; Save
                </Button>
                <Button variant="outline" size="lg" onClick={handleAbandon} disabled={busy}>
                  <RotateCcw className="h-4 w-4" />
                  Discard
                </Button>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="timer_notes">Session notes</Label>
                <Textarea
                  id="timer_notes"
                  placeholder="What did you accomplish in this focus block?"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="min-h-[68px]"
                />
              </div>

              {session.occurrence_id && (
                <label className="flex items-center gap-2 text-xs text-[#3b463b] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={markComplete}
                    onChange={(e) => setMarkComplete(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#4F9D69]"
                  />
                  <span>Also mark linked routine task as completed when saving</span>
                </label>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-base">Recent Saved Sessions</CardTitle>
          <CardDescription>Actual recorded focus time from Supabase</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 max-h-[420px] overflow-y-auto">
          {recentSessions.length === 0 ? (
            <p className="text-xs text-[#788378] py-6 text-center">
              No completed focus sessions recorded yet.
            </p>
          ) : (
            recentSessions.map((s) => (
              <div
                key={s.id}
                className="flex items-start justify-between gap-2 rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] p-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#202820] truncate">{s.title}</p>
                  <p className="text-[11px] text-[#788378] capitalize mt-0.5">
                    {s.session_type} · {s.session_date}
                  </p>
                  {s.notes && <p className="text-[11px] text-[#586458] mt-1 line-clamp-2">{s.notes}</p>}
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF5EC] px-2.5 py-1 text-[11px] font-semibold text-[#347A4D] tabular-nums shrink-0">
                  <Check className="h-3 w-3" />
                  {formatMinutesCompact(Math.round(s.accumulated_seconds / 60))}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { BellRing, VolumeX } from "lucide-react";
import {
  getAlarmRingingState,
  stopAlarm,
  subscribeAlarmState,
  type AlarmRingingState,
} from "@/lib/alarm-sounds";
import { Button } from "@/components/ui/button";

/**
 * Fixed global Mute/Stop banner shown whenever a looping alarm is ringing
 * (auto-stops after 1 minute if not manually muted).
 */
export function GlobalAlarmBanner() {
  const [state, setState] = useState<AlarmRingingState>(() => getAlarmRingingState());
  const [secondsLeft, setSecondsLeft] = useState<number>(60);

  useEffect(() => {
    return subscribeAlarmState((next) => {
      setState(next);
      if (next.ringing && next.endsAt) {
        setSecondsLeft(Math.max(0, Math.ceil((next.endsAt - Date.now()) / 1000)));
      }
    });
  }, []);

  useEffect(() => {
    if (!state.ringing || !state.endsAt) return;
    const endsAt = state.endsAt;
    const timer = window.setInterval(() => {
      setSecondsLeft(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
    }, 500);
    return () => window.clearInterval(timer);
  }, [state.ringing, state.endsAt]);

  if (!state.ringing) return null;

  return (
    <div
      role="alert"
      className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-1.5rem)] max-w-md rounded-2xl border border-[#4F9D69] bg-white px-4 py-3 shadow-xl flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF5EC] text-[#347A4D]">
          <BellRing className="h-5 w-5 animate-pulse" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#202820] truncate">
            {state.label || "Alarm Ringing"}
          </p>
          <p className="text-[11px] text-[#788378] tabular-nums">
            Auto-stops in {secondsLeft}s
          </p>
        </div>
      </div>

      <Button
        type="button"
        variant="destructive"
        size="sm"
        onClick={() => stopAlarm()}
        className="shrink-0"
      >
        <VolumeX className="h-4 w-4" />
        Mute
      </Button>
    </div>
  );
}

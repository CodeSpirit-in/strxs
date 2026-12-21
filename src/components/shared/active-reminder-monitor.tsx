"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { loadAlarmPreferences, playSelectedAlarm, stopAlarm } from "@/lib/alarm-sounds";
import { getCurrentTimeHHMMInTimezone, getTodayInTimezone, timeToMinutes } from "@/lib/date";

const FIRED_KEY = "cm90_fired_alarms";

function getFiredSet(): Set<string> {
  try {
    const raw = window.localStorage.getItem(FIRED_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function markFired(key: string) {
  try {
    const set = getFiredSet();
    set.add(key);
    const arr = Array.from(set).slice(-80);
    window.localStorage.setItem(FIRED_KEY, JSON.stringify(arr));
  } catch {
    // Ignore storage issues
  }
}

/**
 * Lightweight foreground reminder watcher: checks today's task occurrences once per minute
 * and plays the user's selected built-in or local IndexedDB custom alarm sound when due.
 */
export function ActiveReminderMonitor({ userId, timezone }: { userId: string; timezone: string }) {
  const checkingRef = useRef(false);

  useEffect(() => {
    async function checkDue() {
      if (checkingRef.current) return;
      const prefs = loadAlarmPreferences();
      if (!prefs.enabledForReminders) return;

      checkingRef.current = true;
      try {
        const supabase = createClient();
        const todayStr = getTodayInTimezone(timezone);
        const nowHHMM = getCurrentTimeHHMMInTimezone(timezone);
        const nowMins = timeToMinutes(nowHHMM) ?? 0;

        const { data: occs } = await supabase
          .from("task_occurrences")
          .select("id,title_snapshot,scheduled_start_time,status,is_private")
          .eq("user_id", userId)
          .eq("task_date", todayStr)
          .eq("status", "upcoming");

        const fired = getFiredSet();
        for (const occ of occs ?? []) {
          const startM = timeToMinutes(occ.scheduled_start_time);
          if (startM === null) continue;
          // Fire right on time (within 0..1 minute window)
          if (nowMins === startM || nowMins === startM + 1) {
            const key = `${todayStr}:${occ.id}`;
            if (fired.has(key)) continue;
            markFired(key);
            const label = occ.is_private
              ? "Personal Discipline Reminder"
              : `Time for: ${occ.title_snapshot}`;
            await playSelectedAlarm({ loop: true, maxDurationMs: 60_000, label });
            toast(label, {
              description: "Rings for up to 1 min until you tap Mute.",
              duration: 60_000,
              action: {
                label: "Mute",
                onClick: () => stopAlarm(),
              },
            });
            break;
          }
        }
      } catch {
        // Ignore transient network errors
      } finally {
        checkingRef.current = false;
      }
    }

    const timer = window.setInterval(checkDue, 30000);
    return () => window.clearInterval(timer);
  }, [userId, timezone]);

  return null;
}

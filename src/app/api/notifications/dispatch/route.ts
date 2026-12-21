import { NextResponse } from "next/server";
import * as webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";
import { isWebPushConfigured } from "@/lib/env";
import {
  getCurrentTimeHHMMInTimezone,
  getDayOfWeekInTimezone,
  getTodayInTimezone,
  timeToMinutes,
} from "@/lib/date";

function authorizeCron(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const authHeader = request.headers.get("authorization") ?? "";
  return authHeader === `Bearer ${secret}`;
}

export async function POST(request: Request) {
  if (!authorizeCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured." },
      { status: 503 }
    );
  }

  const supabase = createAdminClient();
  const pushReady = isWebPushConfigured();
  if (pushReady) {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT!,
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
      process.env.VAPID_PRIVATE_KEY!
    );
  }

  const now = new Date();
  const nowIso = now.toISOString();

  // 1. Enqueue due reminders for users with push/in-app enabled (respecting user timezone)
  const { data: prefsList } = await supabase
    .from("notification_preferences")
    .select("*")
    .or("in_app_enabled.eq.true,push_enabled.eq.true");

  let enqueued = 0;

  for (const prefs of prefsList ?? []) {
    const tz = prefs.timezone || "Asia/Kolkata";
    const todayStr = getTodayInTimezone(tz, now);
    const nowHHMM = getCurrentTimeHHMMInTimezone(tz, now);
    const nowMins = timeToMinutes(nowHHMM) ?? 0;
    const dow = getDayOfWeekInTimezone(todayStr, tz);

    // Check quiet hours
    if (prefs.quiet_hours_start && prefs.quiet_hours_end) {
      const qs = timeToMinutes(prefs.quiet_hours_start) ?? 0;
      const qe = timeToMinutes(prefs.quiet_hours_end) ?? 0;
      const inQuiet = qs <= qe ? nowMins >= qs && nowMins <= qe : nowMins >= qs || nowMins <= qe;
      if (inQuiet) continue;
    }

    const { data: tasks } = await supabase
      .from("tasks")
      .select("id,title,start_time,reminder_time,reminder_minutes_before,recurrence_type,recurrence_days,once_date,is_private")
      .eq("user_id", prefs.user_id)
      .eq("is_active", true)
      .eq("is_paused", false)
      .eq("reminder_enabled", true);

    for (const task of tasks ?? []) {
      const isDueToday =
        task.recurrence_type === "daily" ||
        (task.recurrence_type === "weekdays" && dow >= 1 && dow <= 5) ||
        (task.recurrence_type === "weekends" && (dow === 0 || dow === 6)) ||
        (task.recurrence_type === "once" && task.once_date === todayStr) ||
        ((task.recurrence_type === "weekly" || task.recurrence_type === "custom") &&
          Array.isArray(task.recurrence_days) &&
          task.recurrence_days.includes(dow));

      if (!isDueToday) continue;

      const baseTime = task.reminder_time || task.start_time;
      if (!baseTime) continue;
      const targetMins = (timeToMinutes(baseTime) ?? 0) - (task.reminder_minutes_before ?? 0);

      // Deliver if within a 5-minute cron window
      if (nowMins >= targetMins && nowMins <= targetMins + 5) {
        const dedupeKey = `task:${task.id}:${todayStr}`;
        const title = task.is_private ? "Personal Discipline Reminder" : `Time for: ${task.title}`;
        const body = task.is_private
          ? "Check your private commitment in your routine."
          : "Open your routine to start or mark this task complete.";

        const { data: occ } = await supabase
          .from("task_occurrences")
          .select("id,status")
          .eq("task_id", task.id)
          .eq("task_date", todayStr)
          .maybeSingle();

        if (occ && occ.status === "completed") continue;

        const { error: insertErr } = await supabase.from("notifications").upsert(
          {
            user_id: prefs.user_id,
            task_id: task.id,
            occurrence_id: occ?.id ?? null,
            type: "task_reminder",
            title,
            body,
            action_url: "/routine",
            scheduled_for: nowIso,
            status: "scheduled",
            dedupe_key: dedupeKey,
          },
          { onConflict: "user_id,dedupe_key", ignoreDuplicates: true }
        );
        if (!insertErr) enqueued++;
      }
    }

    // Journal reminder
    if (prefs.journal_reminder && prefs.journal_reminder_time) {
      const jMins = timeToMinutes(prefs.journal_reminder_time) ?? 0;
      if (nowMins >= jMins && nowMins <= jMins + 5) {
        await supabase.from("notifications").upsert(
          {
            user_id: prefs.user_id,
            type: "journal",
            title: "Time for your daily review & journal",
            body: "Reflect on what went well, distractions, and tomorrow's plan.",
            action_url: "/journal",
            scheduled_for: nowIso,
            status: "scheduled",
            dedupe_key: `journal:${todayStr}`,
          },
          { onConflict: "user_id,dedupe_key", ignoreDuplicates: true }
        );
      }
    }
  }

  // 2. Dispatch scheduled & due snoozed notifications
  const { data: dueNotifications } = await supabase
    .from("notifications")
    .select("*")
    .in("status", ["scheduled", "snoozed"])
    .lte("scheduled_for", nowIso)
    .limit(100);

  let sentPushCount = 0;
  let expiredSubs = 0;

  for (const notif of dueNotifications ?? []) {
    if (pushReady) {
      const { data: subs } = await supabase
        .from("push_subscriptions")
        .select("*")
        .eq("user_id", notif.user_id)
        .eq("is_active", true);

      for (const sub of subs ?? []) {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            JSON.stringify({
              title: notif.title,
              body: notif.body,
              url: notif.action_url || "/routine",
              notificationId: notif.id,
              occurrenceId: notif.occurrence_id,
            })
          );
          sentPushCount++;
          await supabase
            .from("push_subscriptions")
            .update({ last_success_at: nowIso, failure_count: 0, last_error: null })
            .eq("id", sub.id);
        } catch (err: unknown) {
          const statusCode = (err as { statusCode?: number })?.statusCode;
          const message = err instanceof Error ? err.message : "Push delivery failed";
          if (statusCode === 404 || statusCode === 410) {
            expiredSubs++;
            await supabase
              .from("push_subscriptions")
              .update({ is_active: false, last_error: "Subscription expired" })
              .eq("id", sub.id);
          } else {
            await supabase
              .from("push_subscriptions")
              .update({ failure_count: (sub.failure_count ?? 0) + 1, last_error: message })
              .eq("id", sub.id);
          }
        }
      }
    }

    await supabase
      .from("notifications")
      .update({ status: "delivered", delivered_at: nowIso })
      .eq("id", notif.id);
  }

  return NextResponse.json({
    ok: true,
    enqueued,
    deliveredInApp: (dueNotifications ?? []).length,
    sentPushCount,
    expiredSubs,
    pushConfigured: pushReady,
  });
}

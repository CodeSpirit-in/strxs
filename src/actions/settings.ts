"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  challengeSettingsSchema,
  journalQuestionSchema,
  notificationPrefsSchema,
  profileSettingsSchema,
  streakRulesSchema,
} from "@/lib/validations";
import { addDaysToDateStr, getTodayInTimezone } from "@/lib/date";
import {
  buildDefaultRoutineTasks,
  buildDefaultTaskCategories,
  CURRENCY_OPTIONS,
} from "@/lib/defaults";
import { ensureOccurrencesForDate } from "@/services/occurrences";
import { z } from "zod";
import type { ActionResult } from "./auth";

export async function updateProfileSettingsAction(input: unknown): Promise<ActionResult> {
  const parsed = profileSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid profile settings." };
  }
  const data = parsed.data;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const currencyMeta = CURRENCY_OPTIONS.find((c) => c.code === data.currency) ?? CURRENCY_OPTIONS[0];

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: data.full_name,
      timezone: data.timezone,
      currency: currencyMeta.code,
      currency_symbol: currencyMeta.symbol,
      wake_time: data.wake_time,
      phone_free_until: data.phone_free_until,
      sleep_time: data.sleep_time,
      pre_sleep_phone_cutoff: data.pre_sleep_phone_cutoff,
      breakfast_time: data.breakfast_time,
      lunch_time: data.lunch_time,
      dinner_time: data.dinner_time,
      min_meal_gap_minutes: data.min_meal_gap_minutes,
      daily_fullstack_minutes: data.daily_fullstack_minutes,
      daily_tech_minutes: data.daily_tech_minutes,
      daily_dsa_concept_minutes: data.daily_dsa_concept_minutes,
      daily_dsa_practice_minutes: data.daily_dsa_practice_minutes,
      daily_meditation_morning_minutes: data.daily_meditation_morning_minutes,
      daily_meditation_night_minutes: data.daily_meditation_night_minutes,
      daily_exercise_minutes: data.daily_exercise_minutes,
      default_monthly_budget: data.default_monthly_budget,
      private_commitment_title: data.private_commitment_title,
      private_commitment_note: data.private_commitment_note || null,
    })
    .eq("id", user.id);

  if (error) return { ok: false, error: error.message };

  await supabase
    .from("notification_preferences")
    .update({ timezone: data.timezone })
    .eq("user_id", user.id);

  revalidatePath("/", "layout");
  return { ok: true, message: "Preferences updated." };
}

export async function updateNotificationPreferencesAction(input: unknown): Promise<ActionResult> {
  const parsed = notificationPrefsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid preferences." };
  }
  const data = parsed.data;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const { error } = await supabase.from("notification_preferences").upsert(
    {
      user_id: user.id,
      ...data,
      quiet_hours_start: data.quiet_hours_start || null,
      quiet_hours_end: data.quiet_hours_end || null,
    },
    { onConflict: "user_id" }
  );

  if (error) return { ok: false, error: error.message };
  revalidatePath("/settings");
  return { ok: true, message: "Notification preferences saved." };
}

export async function saveChallengeSettingsAction(input: unknown): Promise<ActionResult> {
  const parsed = challengeSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid challenge details." };
  }
  const data = parsed.data;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const endDate = addDaysToDateStr(data.start_date, data.duration_days - 1);

  if (data.id) {
    const { error } = await supabase
      .from("challenges")
      .update({
        name: data.name,
        description: data.description || null,
        start_date: data.start_date,
        end_date: endDate,
        duration_days: data.duration_days,
      })
      .eq("id", data.id)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase.from("challenges").insert({
      user_id: user.id,
      name: data.name,
      description: data.description || null,
      start_date: data.start_date,
      end_date: endDate,
      duration_days: data.duration_days,
      status: "active",
      is_active: true,
    });
    if (error) return { ok: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { ok: true, message: "Challenge updated." };
}

/**
 * Restarts the user's challenge WITHOUT deleting historical task/journal/learning records.
 */
export async function restartChallengeAction(input: {
  reason: string;
  name?: string;
  duration_days?: number;
}): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const [{ data: profile }, { data: current }] = await Promise.all([
    supabase.from("profiles").select("timezone").eq("id", user.id).maybeSingle(),
    supabase
      .from("challenges")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle(),
  ]);

  const timezone = profile?.timezone ?? "Asia/Kolkata";
  const todayStr = getTodayInTimezone(timezone);
  const duration = input.duration_days ?? current?.duration_days ?? 90;
  const endDate = addDaysToDateStr(todayStr, duration - 1);

  if (current) {
    await supabase
      .from("challenges")
      .update({ status: "restarted", is_active: false, restart_reason: input.reason || null })
      .eq("id", current.id)
      .eq("user_id", user.id);
  }

  const { data: fresh, error } = await supabase
    .from("challenges")
    .insert({
      user_id: user.id,
      name: input.name || current?.name || "CHANGE MYSELF – 90 DAYS",
      start_date: todayStr,
      end_date: endDate,
      duration_days: duration,
      status: "active",
      is_active: true,
      restarted_from_id: current?.id ?? null,
      restart_reason: input.reason || null,
    })
    .select("*")
    .single();

  if (error) return { ok: false, error: error.message };

  // Point active future tasks to the new challenge (historical occurrences keep old challenge_id!)
  await supabase
    .from("tasks")
    .update({ challenge_id: fresh.id })
    .eq("user_id", user.id)
    .eq("is_active", true);

  await ensureOccurrencesForDate(supabase, user.id, todayStr, fresh.id, timezone);

  revalidatePath("/", "layout");
  return {
    ok: true,
    message: "New challenge started. All previous historical records were safely preserved.",
  };
}

export async function markNotificationReadAction(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const { error } = await supabase
    .from("notifications")
    .update({ status: "read", read_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function markAllNotificationsReadAction(): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  await supabase
    .from("notifications")
    .update({ status: "read", read_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("read_at", null);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function snoozeNotificationAction(id: string, minutes: number): Promise<ActionResult> {
  const safeMinutes = [5, 10, 15, 30].includes(minutes) ? minutes : 10;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const snoozedUntil = new Date(Date.now() + safeMinutes * 60 * 1000).toISOString();
  const { error } = await supabase
    .from("notifications")
    .update({
      status: "snoozed",
      snoozed_until: snoozedUntil,
      scheduled_for: snoozedUntil,
    })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, message: `Snoozed for ${safeMinutes} minutes.` };
}

export async function dismissNotificationAction(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  await supabase
    .from("notifications")
    .update({ status: "dismissed" })
    .eq("id", id)
    .eq("user_id", user.id);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function sendTestNotificationAction(): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  await supabase.from("notifications").insert({
    user_id: user.id,
    type: "system",
    title: "Reminder test works!",
    body: "In-app notifications are active. Enable Web Push to receive reminders when the app is closed.",
    action_url: "/routine",
    scheduled_for: new Date().toISOString(),
    delivered_at: new Date().toISOString(),
    status: "delivered",
  });
  revalidatePath("/", "layout");
  return { ok: true, message: "Test notification added to your notification center." };
}

/**
 * Updates this user's own streak restart rules & non-negotiable task flags.
 * Does NOT affect any other user or rewrite historical occurrences.
 */
export async function updateStreakRulesAction(input: unknown): Promise<ActionResult> {
  const parsed = streakRulesSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid streak rule." };
  }
  const data = parsed.data;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user.id)
    .maybeSingle();
  const todayStr = getTodayInTimezone(profile?.timezone);

  const { error: profErr } = await supabase
    .from("profiles")
    .update({
      streak_rule_mode: data.streak_rule_mode,
      streak_threshold_percent: data.streak_threshold_percent,
      streak_break_action: data.streak_break_action,
    })
    .eq("id", user.id);
  if (profErr) return { ok: false, error: profErr.message };

  await supabase
    .from("challenges")
    .update({
      streak_rule_mode: data.streak_rule_mode,
      streak_threshold_percent: data.streak_threshold_percent,
      streak_break_action: data.streak_break_action,
    })
    .eq("user_id", user.id)
    .eq("is_active", true);

  if (data.critical_task_ids) {
    // Reset all user tasks first, then enable selected non-negotiables
    await supabase
      .from("tasks")
      .update({ is_streak_critical: false })
      .eq("user_id", user.id)
      .eq("is_active", true);

    await supabase
      .from("task_occurrences")
      .update({ is_streak_critical_snapshot: false })
      .eq("user_id", user.id)
      .eq("task_date", todayStr);

    if (data.critical_task_ids.length > 0) {
      await supabase
        .from("tasks")
        .update({ is_streak_critical: true })
        .eq("user_id", user.id)
        .in("id", data.critical_task_ids);

      await supabase
        .from("task_occurrences")
        .update({ is_streak_critical_snapshot: true })
        .eq("user_id", user.id)
        .eq("task_date", todayStr)
        .in("task_id", data.critical_task_ids);
    }
  }

  revalidatePath("/", "layout");
  return { ok: true, message: "Streak & restart rules updated." };
}

/**
 * Updates this user's custom daily journal reflection questions.
 * Existing journal entries preserve their answers safely in custom_answers JSONB.
 */
export async function updateJournalQuestionsAction(questionsInput: unknown): Promise<ActionResult> {
  const parsed = z.array(journalQuestionSchema).min(1, "Keep at least 1 question.").max(15).safeParse(questionsInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid journal questions." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const { error } = await supabase
    .from("profiles")
    .update({ custom_journal_questions: parsed.data })
    .eq("id", user.id);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/journal");
  revalidatePath("/settings");
  return { ok: true, message: "Journal questions saved for your account." };
}

/**
 * Safely rebuilds or resets a single user's future plan without affecting any other user.
 * Modes:
 * - 'blank': retires active future tasks & removes unused categories (history preserved!)
 * - 'preset': retires current active tasks and loads the optional 90-Day Blueprint
 * - 'reopen_wizard': sets onboarding_completed=false so user can re-run full customization wizard
 */
export async function rebuildUserPlanAction(input: {
  mode: "blank" | "preset" | "reopen_wizard";
  restart_challenge?: boolean;
}): Promise<ActionResult<{ redirectTo?: string }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();
  if (!profile) return { ok: false, error: "Profile not found." };

  const timezone = profile.timezone || "Asia/Kolkata";
  const todayStr = getTodayInTimezone(timezone);
  const nowIso = new Date().toISOString();

  if (input.mode === "reopen_wizard") {
    await supabase
      .from("profiles")
      .update({ onboarding_completed: false })
      .eq("id", user.id);
    revalidatePath("/", "layout");
    return { ok: true, data: { redirectTo: "/onboarding" } };
  }

  // Soft-retire existing active tasks (preserves ALL historical task_occurrences & audit logs!)
  await supabase
    .from("tasks")
    .update({ is_active: false, retired_at: nowIso })
    .eq("user_id", user.id)
    .eq("is_active", true);

  // Remove today's still-upcoming occurrences from retired tasks so user sees their clean fresh plan
  await supabase
    .from("task_occurrences")
    .delete()
    .eq("user_id", user.id)
    .eq("task_date", todayStr)
    .eq("status", "upcoming");

  let activeChallengeId: string | null = null;
  if (input.restart_challenge) {
    const { data: current } = await supabase
      .from("challenges")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle();

    const duration = current?.duration_days ?? 90;
    if (current) {
      await supabase
        .from("challenges")
        .update({ status: "restarted", is_active: false, restart_reason: "Plan rebuilt from Settings" })
        .eq("id", current.id)
        .eq("user_id", user.id);
    }

    const { data: created } = await supabase
      .from("challenges")
      .insert({
        user_id: user.id,
        name: current?.name ?? "CHANGE MYSELF – 90 DAYS",
        start_date: todayStr,
        end_date: addDaysToDateStr(todayStr, duration - 1),
        duration_days: duration,
        streak_rule_mode: profile.streak_rule_mode ?? "completion_percent",
        streak_threshold_percent: profile.streak_threshold_percent ?? 80,
        streak_break_action: profile.streak_break_action ?? "notify",
        status: "active",
        is_active: true,
        restarted_from_id: current?.id ?? null,
      })
      .select("id")
      .single();
    activeChallengeId = created?.id ?? null;
  } else {
    const { data: current } = await supabase
      .from("challenges")
      .select("id")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle();
    activeChallengeId = current?.id ?? null;
  }

  if (input.mode === "blank") {
    await supabase
      .from("task_categories")
      .update({ is_active: false })
      .eq("user_id", user.id);
    await supabase
      .from("profiles")
      .update({ plan_mode: "blank" })
      .eq("id", user.id);

    revalidatePath("/", "layout");
    return {
      ok: true,
      message: "Cleared future routine. You now have a clean blank slate (past history preserved).",
    };
  }

  // mode === 'preset': activate/seed optional 90-day discipline blueprint
  const catTemplates = buildDefaultTaskCategories({
    privateCommitmentTitle: profile.private_commitment_title,
    privateCommitmentNote: profile.private_commitment_note ?? "",
    dailyFullstackMinutes: profile.daily_fullstack_minutes,
    dailyTechMinutes: profile.daily_tech_minutes,
    dailyDsaConceptMinutes: profile.daily_dsa_concept_minutes,
    dailyDsaPracticeMinutes: profile.daily_dsa_practice_minutes,
    dailyMeditationMorningMinutes: profile.daily_meditation_morning_minutes,
    dailyMeditationNightMinutes: profile.daily_meditation_night_minutes,
    dailyExerciseMinutes: profile.daily_exercise_minutes,
  });

  await supabase.from("task_categories").upsert(
    catTemplates.map((c) => ({
      ...c,
      user_id: user.id,
      is_system: false,
      is_active: true,
    })),
    { onConflict: "user_id,code", ignoreDuplicates: false }
  );

  const { data: cats } = await supabase
    .from("task_categories")
    .select("id,code")
    .eq("user_id", user.id);
  const catIdMap = new Map<string, string>((cats ?? []).map((c) => [c.code as string, c.id as string]));

  const routineTemplates = buildDefaultRoutineTasks({
    wake_time: profile.wake_time.slice(0, 5),
    phone_free_until: profile.phone_free_until.slice(0, 5),
    sleep_time: profile.sleep_time.slice(0, 5),
    pre_sleep_phone_cutoff: profile.pre_sleep_phone_cutoff.slice(0, 5),
    breakfast_time: profile.breakfast_time.slice(0, 5),
    lunch_time: profile.lunch_time.slice(0, 5),
    dinner_time: profile.dinner_time.slice(0, 5),
    daily_fullstack_minutes: profile.daily_fullstack_minutes,
    daily_tech_minutes: profile.daily_tech_minutes,
    daily_dsa_concept_minutes: profile.daily_dsa_concept_minutes,
    daily_dsa_practice_minutes: profile.daily_dsa_practice_minutes,
    daily_meditation_morning_minutes: profile.daily_meditation_morning_minutes,
    daily_meditation_night_minutes: profile.daily_meditation_night_minutes,
    daily_exercise_minutes: profile.daily_exercise_minutes,
    private_commitment_title: profile.private_commitment_title,
    private_commitment_note: profile.private_commitment_note ?? "",
  });

  await supabase.from("tasks").insert(
    routineTemplates.map((tpl) => ({
      user_id: user.id,
      challenge_id: activeChallengeId,
      category_id: catIdMap.get(tpl.category_code) ?? null,
      task_code: tpl.task_code,
      title: tpl.title,
      description: tpl.description,
      start_time: tpl.start_time,
      end_time: tpl.end_time,
      target_duration_minutes: tpl.target_duration_minutes,
      recurrence_type: "daily",
      recurrence_days: [0, 1, 2, 3, 4, 5, 6],
      effective_from: todayStr,
      reminder_enabled: true,
      reminder_minutes_before: 0,
      reminder_time: tpl.start_time,
      priority: tpl.priority,
      is_private: Boolean(tpl.is_private),
      is_streak_critical: false,
      is_active: true,
      is_paused: false,
      sort_order: tpl.sort_order,
      metadata: tpl.metadata ?? {},
    }))
  );

  await supabase.from("profiles").update({ plan_mode: "preset" }).eq("id", user.id);
  await ensureOccurrencesForDate(supabase, user.id, todayStr, activeChallengeId, timezone);

  revalidatePath("/", "layout");
  return {
    ok: true,
    message: "Loaded the optional 90-day preset blueprint. You can customize or remove anything.",
  };
}

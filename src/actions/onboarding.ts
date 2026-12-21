"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { onboardingSchema } from "@/lib/validations";
import { addDaysToDateStr, addMinutesToTime, getMonthKey } from "@/lib/date";
import {
  buildDefaultRoutineTasks,
  buildDefaultTaskCategories,
  CURRENCY_OPTIONS,
  DEFAULT_FINANCE_ACCOUNTS,
  DEFAULT_FINANCE_CATEGORIES,
  DEFAULT_JOURNAL_QUESTIONS,
} from "@/lib/defaults";
import { ensureOccurrencesForDate } from "@/services/occurrences";
import type { ActionResult } from "./auth";

export async function completeOnboardingAction(input: unknown): Promise<ActionResult> {
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check your inputs." };
  }

  const data = parsed.data;
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: "You must be signed in to complete setup." };
  }

  const currencyMeta = CURRENCY_OPTIONS.find((c) => c.code === data.currency) ?? CURRENCY_OPTIONS[0];
  const endDate = addDaysToDateStr(data.start_date, data.duration_days - 1);
  const questions =
    data.custom_journal_questions && data.custom_journal_questions.length > 0
      ? data.custom_journal_questions
      : DEFAULT_JOURNAL_QUESTIONS;

  // 1. Update profile with user's own chosen rules, questions & plan mode
  const { error: profileError } = await supabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        email: user.email ?? null,
        full_name: data.full_name,
        plan_mode: data.plan_mode,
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
        streak_rule_mode: data.streak_rule_mode,
        streak_threshold_percent: data.streak_threshold_percent,
        streak_break_action: data.streak_break_action,
        custom_journal_questions: questions,
        onboarding_completed: true,
      },
      { onConflict: "id" }
    );

  if (profileError) {
    return { ok: false, error: profileError.message };
  }

  // 2. Notification preferences
  await supabase.from("notification_preferences").upsert(
    {
      user_id: user.id,
      in_app_enabled: data.in_app_enabled,
      wake_reminder: data.wake_reminder,
      learning_reminder: data.learning_reminder,
      dsa_reminder: data.dsa_reminder,
      meal_reminders: data.meal_reminders,
      exercise_reminder: data.exercise_reminder,
      meditation_reminder: data.meditation_reminder,
      sleep_reminder: data.sleep_reminder,
      timezone: data.timezone,
    },
    { onConflict: "user_id" }
  );

  // 3. Create active challenge with user's own streak rules
  let { data: existingChallenge } = await supabase
    .from("challenges")
    .select("*")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (!existingChallenge) {
    const { data: createdChallenge, error: challengeErr } = await supabase
      .from("challenges")
      .insert({
        user_id: user.id,
        name: data.challenge_name,
        start_date: data.start_date,
        end_date: endDate,
        duration_days: data.duration_days,
        streak_rule_mode: data.streak_rule_mode,
        streak_threshold_percent: data.streak_threshold_percent,
        streak_break_action: data.streak_break_action,
        status: "active",
        is_active: true,
      })
      .select("*")
      .single();

    if (challengeErr) {
      return { ok: false, error: challengeErr.message };
    }
    existingChallenge = createdChallenge;
  }

  // 4. Seed ONLY what the user selected (NO forced blueprint in blank/custom mode!)
  const { count: existingTaskCount } = await supabase
    .from("tasks")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);

  if (data.plan_mode === "preset") {
    const categoryTemplates = buildDefaultTaskCategories({
      privateCommitmentTitle: data.private_commitment_title,
      privateCommitmentNote: data.private_commitment_note,
      dailyFullstackMinutes: data.daily_fullstack_minutes,
      dailyTechMinutes: data.daily_tech_minutes,
      dailyDsaConceptMinutes: data.daily_dsa_concept_minutes,
      dailyDsaPracticeMinutes: data.daily_dsa_practice_minutes,
      dailyMeditationMorningMinutes: data.daily_meditation_morning_minutes,
      dailyMeditationNightMinutes: data.daily_meditation_night_minutes,
      dailyExerciseMinutes: data.daily_exercise_minutes,
    });

    await supabase.from("task_categories").upsert(
      categoryTemplates.map((cat) => ({
        ...cat,
        user_id: user.id,
        is_system: false,
        is_active: true,
      })),
      { onConflict: "user_id,code", ignoreDuplicates: true }
    );

    const { data: userCategories } = await supabase
      .from("task_categories")
      .select("id,code")
      .eq("user_id", user.id);

    const catIdByCode = new Map<string, string>(
      (userCategories ?? []).map((c) => [c.code as string, c.id as string])
    );

    if (!existingTaskCount || existingTaskCount === 0) {
      const routineTemplates = buildDefaultRoutineTasks(data);
      const criticalCodes = new Set(
        (data.selected_pillars ?? [])
          .filter((p) => p.enabled && p.is_streak_critical)
          .map((p) => p.code.toUpperCase())
      );

      await supabase.from("tasks").insert(
        routineTemplates.map((tpl) => ({
          user_id: user.id,
          challenge_id: existingChallenge.id,
          category_id: catIdByCode.get(tpl.category_code) ?? null,
          task_code: tpl.task_code,
          title: tpl.title,
          description: tpl.description,
          start_time: tpl.start_time,
          end_time: tpl.end_time,
          target_duration_minutes: tpl.target_duration_minutes,
          recurrence_type: "daily",
          recurrence_days: [0, 1, 2, 3, 4, 5, 6],
          effective_from: data.start_date,
          reminder_enabled: true,
          reminder_minutes_before: 0,
          reminder_time: tpl.start_time,
          priority: tpl.priority,
          is_private: Boolean(tpl.is_private),
          is_streak_critical: criticalCodes.has(tpl.category_code.toUpperCase()),
          is_active: true,
          is_paused: false,
          sort_order: tpl.sort_order,
          metadata: tpl.metadata ?? {},
        }))
      );
    }
  } else if (data.plan_mode === "custom") {
    const enabledPillars = (data.selected_pillars ?? []).filter((p) => p.enabled);

    if (enabledPillars.length > 0) {
      await supabase.from("task_categories").upsert(
        enabledPillars.map((p, idx) => ({
          user_id: user.id,
          code: p.code.toUpperCase(),
          name: p.name,
          group_type: p.group_type,
          description: p.description || null,
          icon: p.is_private ? "lock" : "check-circle",
          color_token: "primary",
          daily_target_minutes: p.daily_target_minutes,
          sort_order: idx + 1,
          is_private: p.is_private,
          is_system: false,
          is_active: true,
        })),
        { onConflict: "user_id,code", ignoreDuplicates: false }
      );

      const { data: userCategories } = await supabase
        .from("task_categories")
        .select("id,code")
        .eq("user_id", user.id);

      const catIdByCode = new Map<string, string>(
        (userCategories ?? []).map((c) => [c.code as string, c.id as string])
      );

      if (!existingTaskCount || existingTaskCount === 0) {
        const taskRows = enabledPillars
          .filter((p) => p.create_default_task)
          .map((p, idx) => {
            const start = p.start_time || null;
            const end =
              p.end_time ||
              (start && p.daily_target_minutes > 0
                ? addMinutesToTime(start, p.daily_target_minutes)
                : null);
            return {
              user_id: user.id,
              challenge_id: existingChallenge.id,
              category_id: catIdByCode.get(p.code.toUpperCase()) ?? null,
              task_code: `${p.code.toUpperCase()}-1`,
              title: p.name,
              description: p.description || null,
              start_time: start,
              end_time: end,
              target_duration_minutes: p.daily_target_minutes,
              recurrence_type: "daily",
              recurrence_days: [0, 1, 2, 3, 4, 5, 6],
              effective_from: data.start_date,
              reminder_enabled: Boolean(start),
              reminder_minutes_before: 0,
              reminder_time: start,
              priority: p.is_streak_critical ? "high" : "medium",
              is_private: p.is_private,
              is_streak_critical: p.is_streak_critical,
              is_active: true,
              is_paused: false,
              sort_order: idx + 1,
              metadata: p.group_type === "learning" ? { track_code: p.code.toUpperCase() } : {},
            };
          });

        if (taskRows.length > 0) {
          await supabase.from("tasks").insert(taskRows);
        }
      }
    }
  }
  // If plan_mode === 'blank': intentionally create NO task_categories or tasks!

  // 5. Seed finance categories & accounts so monthly finance tracking works right away
  await supabase.from("finance_categories").upsert(
    DEFAULT_FINANCE_CATEGORIES.map((c) => ({
      ...c,
      user_id: user.id,
      is_default: true,
      is_active: true,
    })),
    { onConflict: "user_id,name,type", ignoreDuplicates: true }
  );

  await supabase.from("finance_accounts").upsert(
    DEFAULT_FINANCE_ACCOUNTS.map((a) => ({
      ...a,
      user_id: user.id,
      opening_balance: 0,
      is_active: true,
    })),
    { onConflict: "user_id,name", ignoreDuplicates: true }
  );

  const currentMonthKey = getMonthKey(data.start_date, data.timezone);
  if (data.default_monthly_budget > 0) {
    const { data: existingBudget } = await supabase
      .from("finance_budgets")
      .select("id")
      .eq("user_id", user.id)
      .eq("month_key", currentMonthKey)
      .is("category_id", null)
      .maybeSingle();

    if (!existingBudget) {
      await supabase.from("finance_budgets").insert({
        user_id: user.id,
        month_key: currentMonthKey,
        category_id: null,
        budget_amount: data.default_monthly_budget,
        alert_threshold_percent: 80,
      });
    }
  }

  // 6. Generate today's occurrences for whatever tasks this user chose
  await ensureOccurrencesForDate(
    supabase,
    user.id,
    data.start_date,
    existingChallenge.id,
    data.timezone
  );

  revalidatePath("/", "layout");
  return { ok: true, message: "Your personal plan is ready." };
}

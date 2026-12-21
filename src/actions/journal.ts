"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { journalSchema } from "@/lib/validations";
import type { CommitmentStatus } from "@/types/database";
import type { ActionResult } from "./auth";

export async function saveJournalEntryAction(input: unknown): Promise<ActionResult> {
  const parsed = journalSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid journal entry." };
  }
  const data = parsed.data;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const { data: activeChallenge } = await supabase
    .from("challenges")
    .select("id")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  const { error } = await supabase.from("journal_entries").upsert(
    {
      user_id: user.id,
      challenge_id: activeChallenge?.id ?? null,
      entry_date: data.entry_date,
      achieved: data.achieved,
      failed_to_complete: data.failed_to_complete,
      learned: data.learned,
      distracted_by: data.distracted_by,
      improve_tomorrow: data.improve_tomorrow,
      mood_rating: data.mood_rating ?? null,
      energy_rating: data.energy_rating ?? null,
      extra_notes: data.extra_notes || null,
      custom_answers: data.custom_answers ?? {},
      is_private: true,
    },
    { onConflict: "user_id,entry_date" }
  );

  if (error) return { ok: false, error: error.message };

  revalidatePath("/journal");
  revalidatePath("/progress");
  revalidatePath("/");
  return { ok: true, message: "Private journal saved." };
}

export async function saveReviewReflectionAction(input: {
  review_type: "daily" | "weekly";
  period_start: string;
  period_end: string;
  commitment_status: CommitmentStatus;
  total_tasks: number;
  completed_tasks: number;
  missed_tasks: number;
  skipped_tasks: number;
  learning_minutes: number;
  dsa_solved_count: number;
  meditation_minutes: number;
  exercise_minutes: number;
  sleep_goal_met?: boolean | null;
  phone_free_met?: boolean | null;
  reflection: string;
  accountability_note?: string;
}): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const { data: activeChallenge } = await supabase
    .from("challenges")
    .select("id")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  const completionRate =
    input.total_tasks > 0
      ? Math.round((input.completed_tasks / input.total_tasks) * 1000) / 10
      : 0;

  const { error } = await supabase.from("daily_reviews").upsert(
    {
      user_id: user.id,
      challenge_id: activeChallenge?.id ?? null,
      review_type: input.review_type,
      period_start: input.period_start,
      period_end: input.period_end,
      commitment_status: input.commitment_status,
      total_tasks: input.total_tasks,
      completed_tasks: input.completed_tasks,
      missed_tasks: input.missed_tasks,
      skipped_tasks: input.skipped_tasks,
      completion_rate: completionRate,
      learning_minutes: input.learning_minutes,
      dsa_solved_count: input.dsa_solved_count,
      meditation_minutes: input.meditation_minutes,
      exercise_minutes: input.exercise_minutes,
      sleep_goal_met: input.sleep_goal_met ?? null,
      phone_free_met: input.phone_free_met ?? null,
      reflection: input.reflection.trim() || null,
      accountability_note: input.accountability_note?.trim() || null,
    },
    { onConflict: "user_id,review_type,period_start" }
  );

  if (error) return { ok: false, error: error.message };

  revalidatePath("/journal");
  revalidatePath("/progress");
  revalidatePath("/");
  return { ok: true, message: `${input.review_type === "weekly" ? "Weekly" : "Daily"} review saved.` };
}

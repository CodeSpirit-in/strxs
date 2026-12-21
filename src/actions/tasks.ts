"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { occurrenceStatusSchema, taskCategorySchema, taskSchema } from "@/lib/validations";
import { getTodayInTimezone } from "@/lib/date";
import { ensureOccurrencesForDate } from "@/services/occurrences";
import type { ActionResult } from "./auth";

export async function saveTaskAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = taskSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid task fields." };
  }
  const data = parsed.data;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const [{ data: profile }, { data: activeChallenge }] = await Promise.all([
    supabase.from("profiles").select("timezone").eq("id", user.id).maybeSingle(),
    supabase
      .from("challenges")
      .select("id")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle(),
  ]);

  const timezone = profile?.timezone ?? "Asia/Kolkata";
  const todayStr = getTodayInTimezone(timezone);

  const payload = {
    category_id: data.category_id || null,
    title: data.title,
    description: data.description || null,
    start_time: data.start_time || null,
    end_time: data.end_time || null,
    target_duration_minutes: data.target_duration_minutes,
    recurrence_type: data.recurrence_type,
    recurrence_days: data.recurrence_days,
    once_date: data.recurrence_type === "once" ? data.once_date || todayStr : null,
    reminder_enabled: data.reminder_enabled,
    reminder_minutes_before: data.reminder_minutes_before,
    reminder_time: data.reminder_time || data.start_time || null,
    priority: data.priority,
    is_private: data.is_private,
    is_streak_critical: data.is_streak_critical,
    streak_critical_note: data.streak_critical_note || null,
    is_paused: data.is_paused,
    is_active: data.is_active,
  };

  let taskId = data.id;

  if (data.id) {
    // Update recurring definition ONLY — past occurrences remain untouched!
    const { error } = await supabase
      .from("tasks")
      .update(payload)
      .eq("id", data.id)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: error.message };

    // Also update today's occurrence ONLY if it is still upcoming (not completed/missed/skipped history)
    let categoryCode: string | null = null;
    let categoryGroup = "custom";
    if (payload.category_id) {
      const { data: cat } = await supabase
        .from("task_categories")
        .select("code,group_type")
        .eq("id", payload.category_id)
        .eq("user_id", user.id)
        .maybeSingle();
      categoryCode = cat?.code ?? null;
      categoryGroup = cat?.group_type ?? "custom";
    }

    await supabase
      .from("task_occurrences")
      .update({
        title_snapshot: payload.title,
        description_snapshot: payload.description,
        category_id: payload.category_id,
        category_code_snapshot: categoryCode,
        category_group_snapshot: categoryGroup,
        priority_snapshot: payload.priority,
        scheduled_start_time: payload.start_time,
        scheduled_end_time: payload.end_time,
        target_duration_minutes: payload.target_duration_minutes,
        is_private: payload.is_private,
        is_streak_critical_snapshot: payload.is_streak_critical,
      })
      .eq("task_id", data.id)
      .eq("user_id", user.id)
      .eq("task_date", todayStr)
      .eq("status", "upcoming");
  } else {
    const { data: created, error } = await supabase
      .from("tasks")
      .insert({
        ...payload,
        user_id: user.id,
        challenge_id: activeChallenge?.id ?? null,
        effective_from: todayStr,
      })
      .select("id")
      .single();
    if (error) return { ok: false, error: error.message };
    taskId = created.id;
  }

  await ensureOccurrencesForDate(supabase, user.id, todayStr, activeChallenge?.id ?? null, timezone);

  revalidatePath("/");
  revalidatePath("/routine");
  revalidatePath("/progress");
  return { ok: true, data: { id: taskId! }, message: data.id ? "Task updated." : "Task created." };
}

export async function deleteTaskAction(taskId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  // Soft-retire so historical task_occurrences are preserved!
  const { error } = await supabase
    .from("tasks")
    .update({ is_active: false, retired_at: new Date().toISOString() })
    .eq("id", taskId)
    .eq("user_id", user.id);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/routine");
  return { ok: true, message: "Task removed from future schedule. Past history preserved." };
}

export async function duplicateTaskAction(taskId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const { data: original, error: fetchErr } = await supabase
    .from("tasks")
    .select("*")
    .eq("id", taskId)
    .eq("user_id", user.id)
    .single();
  if (fetchErr || !original) return { ok: false, error: "Task not found." };

  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user.id)
    .maybeSingle();
  const timezone = profile?.timezone ?? "Asia/Kolkata";
  const todayStr = getTodayInTimezone(timezone);

  const { error } = await supabase.from("tasks").insert({
    user_id: user.id,
    challenge_id: original.challenge_id,
    category_id: original.category_id,
    title: `${original.title} (Copy)`,
    description: original.description,
    start_time: original.start_time,
    end_time: original.end_time,
    target_duration_minutes: original.target_duration_minutes,
    recurrence_type: original.recurrence_type,
    recurrence_days: original.recurrence_days,
    effective_from: todayStr,
    reminder_enabled: original.reminder_enabled,
    reminder_minutes_before: original.reminder_minutes_before,
    reminder_time: original.reminder_time,
    priority: original.priority,
    is_private: original.is_private,
    is_active: true,
    is_paused: false,
    sort_order: original.sort_order + 1,
    metadata: original.metadata ?? {},
  });

  if (error) return { ok: false, error: error.message };

  await ensureOccurrencesForDate(supabase, user.id, todayStr, original.challenge_id, timezone);
  revalidatePath("/");
  revalidatePath("/routine");
  return { ok: true, message: "Task duplicated." };
}

export async function togglePauseTaskAction(taskId: string, isPaused: boolean): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const { error } = await supabase
    .from("tasks")
    .update({ is_paused: isPaused })
    .eq("id", taskId)
    .eq("user_id", user.id);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/routine");
  return { ok: true, message: isPaused ? "Task paused." : "Task resumed." };
}

export async function updateOccurrenceStatusAction(input: unknown): Promise<ActionResult> {
  const parsed = occurrenceStatusSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid status update." };
  }

  const data = parsed.data;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const { data: existing, error: fetchErr } = await supabase
    .from("task_occurrences")
    .select("id,task_id,task_date,status,actual_duration_minutes")
    .eq("id", data.occurrence_id)
    .eq("user_id", user.id)
    .single();

  if (fetchErr || !existing) {
    return { ok: false, error: "Task occurrence not found." };
  }

  const updatePayload: Record<string, unknown> = {
    status: data.status,
    completed_at: data.status === "completed" ? new Date().toISOString() : null,
  };
  if (data.actual_duration_minutes !== undefined) {
    updatePayload.actual_duration_minutes = data.actual_duration_minutes;
  }
  if (data.actual_time_value !== undefined) {
    updatePayload.actual_time_value = data.actual_time_value;
  }
  if (data.phone_free_maintained !== undefined) {
    updatePayload.phone_free_maintained = data.phone_free_maintained;
  }
  if (data.notes !== undefined) {
    updatePayload.notes = data.notes;
  }

  const { error: updateErr } = await supabase
    .from("task_occurrences")
    .update(updatePayload)
    .eq("id", data.occurrence_id)
    .eq("user_id", user.id);

  if (updateErr) return { ok: false, error: updateErr.message };

  // Write immutable audit record
  await supabase.from("task_completion_logs").insert({
    user_id: user.id,
    task_id: existing.task_id,
    occurrence_id: existing.id,
    task_date: existing.task_date,
    previous_status: existing.status,
    new_status: data.status,
    note: data.notes ?? null,
    source: data.source,
    actual_duration_minutes: data.actual_duration_minutes ?? existing.actual_duration_minutes ?? null,
  });

  revalidatePath("/");
  revalidatePath("/routine");
  revalidatePath("/progress");
  revalidatePath("/journal");
  return { ok: true };
}

export async function saveTaskCategoryAction(input: unknown): Promise<ActionResult> {
  const parsed = taskCategorySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid category." };
  }
  const data = parsed.data;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  if (data.id) {
    const { error } = await supabase
      .from("task_categories")
      .update({
        code: data.code.toUpperCase(),
        name: data.name,
        group_type: data.group_type,
        description: data.description || null,
        daily_target_minutes: data.daily_target_minutes,
        is_private: data.is_private,
        is_active: data.is_active,
      })
      .eq("id", data.id)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase.from("task_categories").insert({
      user_id: user.id,
      code: data.code.toUpperCase(),
      name: data.name,
      group_type: data.group_type,
      description: data.description || null,
      daily_target_minutes: data.daily_target_minutes,
      is_private: data.is_private,
      is_active: data.is_active,
      is_system: false,
      sort_order: 20,
    });
    if (error) return { ok: false, error: error.message };
  }

  revalidatePath("/settings");
  revalidatePath("/routine");
  return { ok: true, message: "Category saved." };
}

export async function deleteTaskCategoryAction(categoryId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const { error } = await supabase
    .from("task_categories")
    .delete()
    .eq("id", categoryId)
    .eq("user_id", user.id);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/settings");
  revalidatePath("/routine");
  return { ok: true, message: "Category deleted." };
}

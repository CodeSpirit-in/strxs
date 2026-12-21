"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { dsaProblemSchema, learningLogSchema } from "@/lib/validations";
import { getTodayInTimezone } from "@/lib/date";
import type { ActionResult } from "./auth";
import type { FocusSession, SessionType } from "@/types/database";

export async function saveLearningLogAction(input: unknown): Promise<ActionResult> {
  const parsed = learningLogSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid learning log." };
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

  const payload = {
    log_date: data.log_date,
    track_code: data.track_code,
    topic: data.topic,
    subtopic: data.subtopic || null,
    concepts_studied: data.concepts_studied || null,
    difficulty: data.difficulty || null,
    resources: data.resources,
    duration_minutes: data.duration_minutes,
    session_slot: data.session_slot || "general",
    notes: data.notes || null,
    task_id: data.task_id || null,
  };

  if (data.id) {
    const { error } = await supabase
      .from("learning_logs")
      .update(payload)
      .eq("id", data.id)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase.from("learning_logs").insert({
      ...payload,
      user_id: user.id,
      challenge_id: activeChallenge?.id ?? null,
    });
    if (error) return { ok: false, error: error.message };
  }

  revalidatePath("/");
  revalidatePath("/learning");
  revalidatePath("/progress");
  return { ok: true, message: data.id ? "Learning log updated." : "Learning logged." };
}

export async function deleteLearningLogAction(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const { error } = await supabase
    .from("learning_logs")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/learning");
  revalidatePath("/progress");
  return { ok: true, message: "Log deleted." };
}

export async function saveDsaProblemAction(input: unknown): Promise<ActionResult> {
  const parsed = dsaProblemSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid DSA problem." };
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

  const payload = {
    solved_date: data.solved_date,
    problem_name: data.problem_name,
    platform: data.platform,
    topic: data.topic,
    difficulty: data.difficulty,
    status: data.status,
    problem_url: data.problem_url || null,
    time_spent_minutes: data.time_spent_minutes,
    notes: data.notes || null,
  };

  if (data.id) {
    const { error } = await supabase
      .from("dsa_problems")
      .update(payload)
      .eq("id", data.id)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase.from("dsa_problems").insert({
      ...payload,
      user_id: user.id,
      challenge_id: activeChallenge?.id ?? null,
    });
    if (error) return { ok: false, error: error.message };
  }

  revalidatePath("/");
  revalidatePath("/learning");
  revalidatePath("/progress");
  return { ok: true, message: data.id ? "Problem updated." : "DSA problem saved." };
}

export async function deleteDsaProblemAction(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const { error } = await supabase
    .from("dsa_problems")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/learning");
  revalidatePath("/progress");
  return { ok: true, message: "Problem deleted." };
}

export async function startFocusSessionAction(input: {
  client_session_key: string;
  title: string;
  session_type: SessionType;
  target_minutes: number;
  task_id?: string | null;
  occurrence_id?: string | null;
}): Promise<ActionResult<FocusSession>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  // Dedupe: return existing session with same client_session_key
  const { data: existing } = await supabase
    .from("focus_sessions")
    .select("*")
    .eq("user_id", user.id)
    .eq("client_session_key", input.client_session_key)
    .maybeSingle();

  if (existing) {
    return { ok: true, data: existing as FocusSession };
  }

  const [{ data: profile }, { data: activeChallenge }] = await Promise.all([
    supabase.from("profiles").select("timezone").eq("id", user.id).maybeSingle(),
    supabase
      .from("challenges")
      .select("id")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle(),
  ]);

  const nowIso = new Date().toISOString();
  const sessionDate = getTodayInTimezone(profile?.timezone);

  const { data: created, error } = await supabase
    .from("focus_sessions")
    .insert({
      user_id: user.id,
      challenge_id: activeChallenge?.id ?? null,
      task_id: input.task_id || null,
      occurrence_id: input.occurrence_id || null,
      client_session_key: input.client_session_key,
      title: input.title.trim() || "Focus Session",
      session_type: input.session_type,
      session_date: sessionDate,
      target_seconds: Math.max(60, Math.min(43200, Math.round(input.target_minutes * 60))),
      accumulated_seconds: 0,
      started_at: nowIso,
      last_resumed_at: nowIso,
      status: "running",
    })
    .select("*")
    .single();

  if (error) return { ok: false, error: error.message };

  if (input.occurrence_id) {
    await supabase
      .from("task_occurrences")
      .update({ status: "in_progress" })
      .eq("id", input.occurrence_id)
      .eq("user_id", user.id)
      .eq("status", "upcoming");
  }

  revalidatePath("/learning");
  revalidatePath("/");
  return { ok: true, data: created as FocusSession };
}

export async function pauseFocusSessionAction(input: {
  session_id: string;
  accumulated_seconds: number;
}): Promise<ActionResult<FocusSession>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const { data: session, error: fetchErr } = await supabase
    .from("focus_sessions")
    .select("*")
    .eq("id", input.session_id)
    .eq("user_id", user.id)
    .single();
  if (fetchErr || !session) return { ok: false, error: "Session not found." };

  const safeSeconds = Math.max(
    session.accumulated_seconds,
    Math.min(86400, Math.floor(input.accumulated_seconds))
  );

  const { data: updated, error } = await supabase
    .from("focus_sessions")
    .update({
      status: "paused",
      accumulated_seconds: safeSeconds,
      paused_at: new Date().toISOString(),
      last_resumed_at: null,
    })
    .eq("id", input.session_id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error) return { ok: false, error: error.message };
  return { ok: true, data: updated as FocusSession };
}

export async function resumeFocusSessionAction(sessionId: string): Promise<ActionResult<FocusSession>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const { data: updated, error } = await supabase
    .from("focus_sessions")
    .update({
      status: "running",
      last_resumed_at: new Date().toISOString(),
      paused_at: null,
    })
    .eq("id", sessionId)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error) return { ok: false, error: error.message };
  return { ok: true, data: updated as FocusSession };
}

export async function completeFocusSessionAction(input: {
  session_id: string;
  accumulated_seconds: number;
  notes?: string;
  mark_occurrence_complete?: boolean;
}): Promise<ActionResult<FocusSession>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const { data: session, error: fetchErr } = await supabase
    .from("focus_sessions")
    .select("*")
    .eq("id", input.session_id)
    .eq("user_id", user.id)
    .single();
  if (fetchErr || !session) return { ok: false, error: "Session not found." };

  if (session.status === "completed") {
    return { ok: true, data: session as FocusSession, message: "Session already saved." };
  }

  const safeSeconds = Math.max(
    session.accumulated_seconds,
    Math.min(86400, Math.floor(input.accumulated_seconds))
  );

  const { data: updated, error } = await supabase
    .from("focus_sessions")
    .update({
      status: "completed",
      accumulated_seconds: safeSeconds,
      ended_at: new Date().toISOString(),
      last_resumed_at: null,
      notes: input.notes?.trim() || null,
    })
    .eq("id", input.session_id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error) return { ok: false, error: error.message };

  const mins = Math.max(1, Math.round(safeSeconds / 60));
  if (input.mark_occurrence_complete && session.occurrence_id) {
    const { data: occ } = await supabase
      .from("task_occurrences")
      .select("id,task_id,task_date,status")
      .eq("id", session.occurrence_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (occ) {
      await supabase
        .from("task_occurrences")
        .update({
          status: "completed",
          completed_at: new Date().toISOString(),
          actual_duration_minutes: mins,
          notes: input.notes?.trim() || null,
        })
        .eq("id", occ.id)
        .eq("user_id", user.id);

      await supabase.from("task_completion_logs").insert({
        user_id: user.id,
        task_id: occ.task_id,
        occurrence_id: occ.id,
        task_date: occ.task_date,
        previous_status: occ.status,
        new_status: "completed",
        note: `Completed via focus timer (${mins}m)`,
        source: "timer",
        actual_duration_minutes: mins,
      });
    }
  }

  revalidatePath("/");
  revalidatePath("/learning");
  revalidatePath("/routine");
  revalidatePath("/progress");
  return { ok: true, data: updated as FocusSession, message: `Saved ${mins}m focus session.` };
}

export async function abandonFocusSessionAction(sessionId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const { error } = await supabase
    .from("focus_sessions")
    .update({
      status: "abandoned",
      ended_at: new Date().toISOString(),
      last_resumed_at: null,
    })
    .eq("id", sessionId)
    .eq("user_id", user.id);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/learning");
  return { ok: true, message: "Timer reset." };
}

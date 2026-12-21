import { NextResponse } from "next/server";
import { z } from "zod";
import { getApiUser } from "@/lib/auth";

const actionSchema = z.object({
  action: z.enum(["complete", "snooze", "dismiss"]),
  notificationId: z.string().uuid().nullable().optional(),
  occurrenceId: z.string().uuid().nullable().optional(),
  snoozeMinutes: z.number().int().min(5).max(30).optional(),
});

export async function POST(request: Request) {
  const auth = await getApiUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid action payload" }, { status: 400 });
  }

  const { action, notificationId, occurrenceId, snoozeMinutes } = parsed.data;

  if (action === "complete" && occurrenceId) {
    const { data: occ } = await auth.supabase
      .from("task_occurrences")
      .select("id,task_id,task_date,status")
      .eq("id", occurrenceId)
      .eq("user_id", auth.user.id)
      .maybeSingle();

    if (occ) {
      await auth.supabase
        .from("task_occurrences")
        .update({ status: "completed", completed_at: new Date().toISOString() })
        .eq("id", occ.id)
        .eq("user_id", auth.user.id);

      await auth.supabase.from("task_completion_logs").insert({
        user_id: auth.user.id,
        task_id: occ.task_id,
        occurrence_id: occ.id,
        task_date: occ.task_date,
        previous_status: occ.status,
        new_status: "completed",
        note: "Marked complete from notification",
        source: "notification",
      });
    }

    if (notificationId) {
      await auth.supabase
        .from("notifications")
        .update({ status: "completed", read_at: new Date().toISOString() })
        .eq("id", notificationId)
        .eq("user_id", auth.user.id);
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "snooze" && notificationId) {
    const mins = snoozeMinutes ?? 10;
    const nextTime = new Date(Date.now() + mins * 60 * 1000).toISOString();
    await auth.supabase
      .from("notifications")
      .update({ status: "snoozed", snoozed_until: nextTime, scheduled_for: nextTime })
      .eq("id", notificationId)
      .eq("user_id", auth.user.id);
    return NextResponse.json({ ok: true });
  }

  if (action === "dismiss" && notificationId) {
    await auth.supabase
      .from("notifications")
      .update({ status: "dismissed" })
      .eq("id", notificationId)
      .eq("user_id", auth.user.id);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ ok: false, error: "Nothing to do" }, { status: 400 });
}

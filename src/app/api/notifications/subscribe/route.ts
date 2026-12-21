import { NextResponse } from "next/server";
import { z } from "zod";
import { getApiUser } from "@/lib/auth";

const subscribeSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
  deviceLabel: z.string().max(100).optional(),
});

export async function POST(request: Request) {
  const auth = await getApiUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = subscribeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid push subscription payload" }, { status: 400 });
  }

  const userAgent = request.headers.get("user-agent") ?? null;
  const { error } = await auth.supabase.from("push_subscriptions").upsert(
    {
      user_id: auth.user.id,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
      user_agent: userAgent,
      device_label: parsed.data.deviceLabel ?? "Web Browser",
      is_active: true,
      failure_count: 0,
      last_error: null,
    },
    { onConflict: "user_id,endpoint" }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await auth.supabase
    .from("notification_preferences")
    .update({ push_enabled: true, browser_enabled: true })
    .eq("user_id", auth.user.id);

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const auth = await getApiUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const endpoint = typeof body?.endpoint === "string" ? body.endpoint : null;

  if (endpoint) {
    await auth.supabase
      .from("push_subscriptions")
      .delete()
      .eq("user_id", auth.user.id)
      .eq("endpoint", endpoint);
  } else {
    await auth.supabase.from("push_subscriptions").delete().eq("user_id", auth.user.id);
  }

  return NextResponse.json({ ok: true });
}

import { getAuthContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isWebPushConfigured } from "@/lib/env";
import { SettingsWorkspace } from "@/components/settings/settings-workspace";
import type {
  Challenge,
  NotificationPreferences,
  PushSubscriptionRecord,
  Task,
  TaskCategory,
} from "@/types/database";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const ctx = await getAuthContext();
  const supabase = await createClient();

  const initialTab =
    params.tab &&
    ["profile", "plan", "challenge", "categories", "notifications", "account"].includes(params.tab)
      ? params.tab
      : "profile";

  const [challengesRes, categoriesRes, pushSubsRes, activeTasksRes] = await Promise.all([
    supabase
      .from("challenges")
      .select("*")
      .eq("user_id", ctx.userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("task_categories")
      .select("*")
      .eq("user_id", ctx.userId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("push_subscriptions")
      .select("*")
      .eq("user_id", ctx.userId)
      .eq("is_active", true),
    supabase
      .from("tasks")
      .select("*")
      .eq("user_id", ctx.userId)
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
  ]);

  return (
    <SettingsWorkspace
      initialTab={initialTab}
      email={ctx.email}
      profile={ctx.profile}
      activeChallenge={ctx.activeChallenge}
      challengeHistory={(challengesRes.data ?? []) as Challenge[]}
      categories={(categoriesRes.data ?? []) as TaskCategory[]}
      activeTasks={(activeTasksRes.data ?? []) as Task[]}
      notificationPrefs={ctx.notificationPrefs as NotificationPreferences | null}
      activePushSubs={(pushSubsRes.data ?? []) as PushSubscriptionRecord[]}
      webPushServerReady={isWebPushConfigured()}
      vapidPublicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""}
    />
  );
}

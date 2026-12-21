import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Challenge, NotificationPreferences, Profile } from "@/types/database";
import { getTodayInTimezone } from "@/lib/date";

export interface AuthContext {
  userId: string;
  email: string;
  profile: Profile;
  activeChallenge: Challenge | null;
  notificationPrefs: NotificationPreferences | null;
  todayStr: string;
}

export async function requireAuth(): Promise<{ userId: string; email: string }> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  return { userId: user.id, email: user.email ?? "" };
}

export async function getAuthContext(options?: { requireOnboarding?: boolean }): Promise<AuthContext> {
  const requireOnboarding = options?.requireOnboarding ?? true;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    const { data: created } = await supabase
      .from("profiles")
      .insert({
        id: user.id,
        email: user.email ?? null,
        full_name: (user.user_metadata?.full_name as string | undefined) ?? "",
      })
      .select("*")
      .single();
    profile = created;
  }

  if (!profile) {
    redirect("/login");
  }

  if (requireOnboarding && !profile.onboarding_completed) {
    redirect("/onboarding");
  }

  const [{ data: activeChallenge }, { data: notificationPrefs }] = await Promise.all([
    supabase
      .from("challenges")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("notification_preferences")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  const todayStr = getTodayInTimezone(profile.timezone);

  return {
    userId: user.id,
    email: user.email ?? profile.email ?? "",
    profile: profile as Profile,
    activeChallenge: (activeChallenge as Challenge | null) ?? null,
    notificationPrefs: (notificationPrefs as NotificationPreferences | null) ?? null,
    todayStr,
  };
}

export async function getApiUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;
  return { supabase, user };
}

import { getAuthContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getProgressAnalytics } from "@/services/analytics";
import { ProgressWorkspace } from "@/components/progress/progress-workspace";

export default async function ProgressPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; tab?: string }>;
}) {
  const params = await searchParams;
  const ctx = await getAuthContext();
  const supabase = await createClient();

  const rangeDays: 7 | 30 | 90 =
    params.range === "7" ? 7 : params.range === "30" ? 30 : 90;
  const initialTab =
    params.tab && ["heatmap", "streaks", "habits", "learning", "finance"].includes(params.tab)
      ? params.tab
      : "heatmap";

  const analytics = await getProgressAnalytics(
    supabase,
    ctx.userId,
    ctx.profile,
    ctx.todayStr,
    rangeDays,
    ctx.activeChallenge?.start_date ?? null
  );

  return (
    <ProgressWorkspace
      initialTab={initialTab}
      analytics={analytics}
      currency={ctx.profile.currency}
      currencySymbol={ctx.profile.currency_symbol}
    />
  );
}

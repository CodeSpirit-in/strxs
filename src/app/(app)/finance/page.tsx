import { getAuthContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getMonthKey } from "@/lib/date";
import { getMonthlyFinanceOverview } from "@/services/finance";
import { FinanceWorkspace } from "@/components/finance/finance-workspace";

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; tab?: string }>;
}) {
  const params = await searchParams;
  const ctx = await getAuthContext();
  const supabase = await createClient();

  const currentMonthKey = getMonthKey(ctx.todayStr, ctx.profile.timezone);
  const selectedMonth =
    params.month && /^\d{4}-\d{2}$/.test(params.month) ? params.month : currentMonthKey;
  const initialTab =
    params.tab && ["overview", "transactions", "budgets", "recurring", "report"].includes(params.tab)
      ? params.tab
      : "overview";

  const overview = await getMonthlyFinanceOverview(
    supabase,
    ctx.userId,
    selectedMonth,
    Number(ctx.profile.default_monthly_budget ?? 0)
  );

  return (
    <FinanceWorkspace
      initialTab={initialTab}
      todayStr={ctx.todayStr}
      currency={ctx.profile.currency}
      currencySymbol={ctx.profile.currency_symbol}
      overview={overview}
    />
  );
}

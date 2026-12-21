import type { SupabaseClient } from "@supabase/supabase-js";
import { getMonthDateRange, shiftMonthKey } from "@/lib/date";
import type {
  FinanceAccount,
  FinanceBudget,
  FinanceCategory,
  FinanceRecurring,
  FinanceTransaction,
} from "@/types/database";

export interface MonthlyFinanceOverview {
  monthKey: string;
  monthLabel: string;
  totalExpense: number;
  totalIncome: number;
  netSavings: number;
  overallBudget: number;
  budgetUsedPercent: number;
  budgetAlertThreshold: number;
  transactions: FinanceTransaction[];
  categories: FinanceCategory[];
  accounts: FinanceAccount[];
  budgets: FinanceBudget[];
  recurring: FinanceRecurring[];
  categoryBreakdown: Array<{
    categoryId: string | null;
    name: string;
    spent: number;
    limit: number;
    percent: number;
    isOverBudget: boolean;
  }>;
  dailySpendSeries: Array<{ day: string; expense: number; income: number }>;
  monthlyTrendSeries: Array<{ monthKey: string; label: string; expense: number; income: number }>;
  paymentBreakdown: Array<{ method: string; amount: number }>;
}

export async function getMonthlyFinanceOverview(
  supabase: SupabaseClient,
  userId: string,
  monthKey: string,
  defaultMonthlyBudget: number
): Promise<MonthlyFinanceOverview> {
  const { start, end, label } = getMonthDateRange(monthKey);
  const sixMonthsStartKey = shiftMonthKey(monthKey, -5);
  const sixMonthsStart = getMonthDateRange(sixMonthsStartKey).start;

  const [
    { data: monthTxRows },
    { data: trendTxRows },
    { data: catRows },
    { data: accountRows },
    { data: budgetRows },
    { data: recurringRows },
  ] = await Promise.all([
    supabase
      .from("finance_transactions")
      .select("*")
      .eq("user_id", userId)
      .gte("transaction_date", start)
      .lte("transaction_date", end)
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("finance_transactions")
      .select("type,amount,transaction_date")
      .eq("user_id", userId)
      .gte("transaction_date", sixMonthsStart)
      .lte("transaction_date", end),
    supabase
      .from("finance_categories")
      .select("*")
      .eq("user_id", userId)
      .order("type", { ascending: true })
      .order("sort_order", { ascending: true }),
    supabase
      .from("finance_accounts")
      .select("*")
      .eq("user_id", userId)
      .order("is_default", { ascending: false })
      .order("name", { ascending: true }),
    supabase
      .from("finance_budgets")
      .select("*")
      .eq("user_id", userId)
      .eq("month_key", monthKey),
    supabase
      .from("finance_recurring")
      .select("*")
      .eq("user_id", userId)
      .order("is_active", { ascending: false })
      .order("next_due_date", { ascending: true }),
  ]);

  const transactions = (monthTxRows ?? []) as FinanceTransaction[];
  const categories = (catRows ?? []) as FinanceCategory[];
  const accounts = (accountRows ?? []) as FinanceAccount[];
  const budgets = (budgetRows ?? []) as FinanceBudget[];
  const recurring = (recurringRows ?? []) as FinanceRecurring[];

  const totalExpense = transactions
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const totalIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const overallBudgetRow = budgets.find((b) => b.category_id === null);
  const overallBudget = Number(overallBudgetRow?.budget_amount ?? defaultMonthlyBudget ?? 0);
  const budgetAlertThreshold = overallBudgetRow?.alert_threshold_percent ?? 80;
  const budgetUsedPercent = overallBudget > 0 ? Math.round((totalExpense / overallBudget) * 100) : 0;

  // Per-category breakdown
  const spentByCatId = new Map<string, number>();
  for (const t of transactions) {
    if (t.type !== "expense") continue;
    const key = t.category_id ?? "uncategorized";
    spentByCatId.set(key, (spentByCatId.get(key) ?? 0) + Number(t.amount));
  }

  const budgetByCatId = new Map<string, number>();
  for (const b of budgets) {
    if (b.category_id) budgetByCatId.set(b.category_id, Number(b.budget_amount));
  }

  const categoryBreakdown: MonthlyFinanceOverview["categoryBreakdown"] = categories
    .filter((c) => c.type === "expense" && c.is_active)
    .map((c) => {
      const spent = spentByCatId.get(c.id) ?? 0;
      const limit = budgetByCatId.get(c.id) ?? Number(c.monthly_limit ?? 0);
      const percent = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      return {
        categoryId: c.id as string | null,
        name: c.name,
        spent,
        limit,
        percent,
        isOverBudget: limit > 0 && spent > limit,
      };
    })
    .filter((c) => c.spent > 0 || c.limit > 0)
    .sort((a, b) => b.spent - a.spent);

  const uncatSpent = spentByCatId.get("uncategorized") ?? 0;
  if (uncatSpent > 0) {
    categoryBreakdown.push({
      categoryId: null,
      name: "Uncategorized",
      spent: uncatSpent,
      limit: 0,
      percent: 0,
      isOverBudget: false,
    });
  }

  // Daily expense/income series for current month
  const dailyMap = new Map<string, { expense: number; income: number }>();
  for (const t of transactions) {
    const day = t.transaction_date.slice(8, 10);
    const curr = dailyMap.get(day) ?? { expense: 0, income: 0 };
    if (t.type === "expense") curr.expense += Number(t.amount);
    else curr.income += Number(t.amount);
    dailyMap.set(day, curr);
  }
  const daysInMonth = Number(end.slice(8, 10));
  const dailySpendSeries = Array.from({ length: daysInMonth }, (_, idx) => {
    const day = String(idx + 1).padStart(2, "0");
    const vals = dailyMap.get(day) ?? { expense: 0, income: 0 };
    return { day, expense: Math.round(vals.expense), income: Math.round(vals.income) };
  });

  // 6-month trend
  const monthBuckets = new Map<string, { expense: number; income: number }>();
  for (let i = -5; i <= 0; i++) {
    monthBuckets.set(shiftMonthKey(monthKey, i), { expense: 0, income: 0 });
  }
  for (const t of trendTxRows ?? []) {
    const mk = String(t.transaction_date).slice(0, 7);
    const b = monthBuckets.get(mk);
    if (!b) continue;
    if (t.type === "expense") b.expense += Number(t.amount);
    else b.income += Number(t.amount);
  }
  const monthlyTrendSeries = Array.from(monthBuckets.entries()).map(([mk, vals]) => ({
    monthKey: mk,
    label: getMonthDateRange(mk).label.slice(0, 3),
    expense: Math.round(vals.expense),
    income: Math.round(vals.income),
  }));

  // Payment method breakdown
  const methodMap = new Map<string, number>();
  for (const t of transactions) {
    if (t.type !== "expense") continue;
    const m = t.payment_method.toUpperCase();
    methodMap.set(m, (methodMap.get(m) ?? 0) + Number(t.amount));
  }
  const paymentBreakdown = Array.from(methodMap.entries())
    .map(([method, amount]) => ({ method, amount: Math.round(amount) }))
    .sort((a, b) => b.amount - a.amount);

  return {
    monthKey,
    monthLabel: label,
    totalExpense,
    totalIncome,
    netSavings: totalIncome - totalExpense,
    overallBudget,
    budgetUsedPercent,
    budgetAlertThreshold,
    transactions,
    categories,
    accounts,
    budgets,
    recurring,
    categoryBreakdown,
    dailySpendSeries,
    monthlyTrendSeries,
    paymentBreakdown,
  };
}

"use server";

import { revalidatePath } from "next/cache";
import { addMonths, addWeeks, addYears, format, parseISO } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import {
  financeAccountSchema,
  financeBudgetSchema,
  financeCategorySchema,
  financeRecurringSchema,
  financeTransactionSchema,
} from "@/lib/validations";
import { getMonthDateRange, getMonthKey } from "@/lib/date";
import type { ActionResult } from "./auth";

export async function saveFinanceTransactionAction(input: unknown): Promise<ActionResult> {
  const parsed = financeTransactionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid transaction details." };
  }
  const data = parsed.data;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const payload = {
    type: data.type,
    amount: data.amount,
    title: data.title,
    category_id: data.category_id || null,
    account_id: data.account_id || null,
    payment_method: data.payment_method,
    transaction_date: data.transaction_date,
    tags: data.tags,
    note: data.note || null,
  };

  if (data.id) {
    const { error } = await supabase
      .from("finance_transactions")
      .update(payload)
      .eq("id", data.id)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase.from("finance_transactions").insert({
      ...payload,
      user_id: user.id,
    });
    if (error) return { ok: false, error: error.message };

    // Budget alert check (only for expenses)
    if (data.type === "expense") {
      const monthKey = getMonthKey(data.transaction_date);
      const { start, end } = getMonthDateRange(monthKey);
      const [{ data: prefs }, { data: profile }, { data: overallBudget }, { data: monthExpenses }] =
        await Promise.all([
          supabase
            .from("notification_preferences")
            .select("finance_budget_alerts")
            .eq("user_id", user.id)
            .maybeSingle(),
          supabase
            .from("profiles")
            .select("default_monthly_budget,currency_symbol")
            .eq("id", user.id)
            .maybeSingle(),
          supabase
            .from("finance_budgets")
            .select("budget_amount,alert_threshold_percent")
            .eq("user_id", user.id)
            .eq("month_key", monthKey)
            .is("category_id", null)
            .maybeSingle(),
          supabase
            .from("finance_transactions")
            .select("amount")
            .eq("user_id", user.id)
            .eq("type", "expense")
            .gte("transaction_date", start)
            .lte("transaction_date", end),
        ]);

      const budget = Number(overallBudget?.budget_amount ?? profile?.default_monthly_budget ?? 0);
      const threshold = overallBudget?.alert_threshold_percent ?? 80;
      const spent = (monthExpenses ?? []).reduce((a, r) => a + Number(r.amount), 0);

      if (prefs?.finance_budget_alerts !== false && budget > 0 && spent >= (budget * threshold) / 100) {
        const isOver = spent > budget;
        const level = isOver ? "over100" : `warn${threshold}`;
        const symbol = profile?.currency_symbol ?? "₹";
        await supabase.from("notifications").upsert(
          {
            user_id: user.id,
            type: "finance_budget",
            title: isOver ? "Monthly budget exceeded" : `Budget alert: ${Math.round((spent / budget) * 100)}% used`,
            body: `You have spent ${symbol}${Math.round(spent).toLocaleString("en-IN")} of your ${symbol}${Math.round(budget).toLocaleString("en-IN")} budget for ${monthKey}.`,
            action_url: "/finance",
            scheduled_for: new Date().toISOString(),
            delivered_at: new Date().toISOString(),
            status: "delivered",
            dedupe_key: `budget:${monthKey}:${level}`,
          },
          { onConflict: "user_id,dedupe_key", ignoreDuplicates: true }
        );
      }
    }
  }

  revalidatePath("/");
  revalidatePath("/finance");
  revalidatePath("/progress");
  return { ok: true, message: data.id ? "Transaction updated." : `${data.type === "expense" ? "Expense" : "Income"} added.` };
}

export async function deleteFinanceTransactionAction(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const { error } = await supabase
    .from("finance_transactions")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/");
  revalidatePath("/finance");
  revalidatePath("/progress");
  return { ok: true, message: "Transaction deleted." };
}

export async function saveFinanceCategoryAction(input: unknown): Promise<ActionResult> {
  const parsed = financeCategorySchema.safeParse(input);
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
      .from("finance_categories")
      .update({
        name: data.name,
        type: data.type,
        icon: data.icon,
        monthly_limit: data.monthly_limit,
        is_active: data.is_active,
      })
      .eq("id", data.id)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase.from("finance_categories").insert({
      user_id: user.id,
      name: data.name,
      type: data.type,
      icon: data.icon,
      monthly_limit: data.monthly_limit,
      is_active: data.is_active,
      is_default: false,
      sort_order: 50,
    });
    if (error) return { ok: false, error: error.message };
  }

  revalidatePath("/finance");
  revalidatePath("/settings");
  return { ok: true, message: "Finance category saved." };
}

export async function deleteFinanceCategoryAction(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const { error } = await supabase
    .from("finance_categories")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/finance");
  revalidatePath("/settings");
  return { ok: true, message: "Category removed." };
}

export async function saveFinanceAccountAction(input: unknown): Promise<ActionResult> {
  const parsed = financeAccountSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid account." };
  }
  const data = parsed.data;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  if (data.is_default) {
    await supabase
      .from("finance_accounts")
      .update({ is_default: false })
      .eq("user_id", user.id);
  }

  if (data.id) {
    const { error } = await supabase
      .from("finance_accounts")
      .update({
        name: data.name,
        account_type: data.account_type,
        opening_balance: data.opening_balance,
        is_default: data.is_default,
      })
      .eq("id", data.id)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase.from("finance_accounts").insert({
      user_id: user.id,
      name: data.name,
      account_type: data.account_type,
      opening_balance: data.opening_balance,
      is_default: data.is_default,
      is_active: true,
    });
    if (error) return { ok: false, error: error.message };
  }

  revalidatePath("/finance");
  revalidatePath("/settings");
  return { ok: true, message: "Account saved." };
}

export async function deleteFinanceAccountAction(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const { error } = await supabase
    .from("finance_accounts")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/finance");
  return { ok: true, message: "Account deleted." };
}

export async function saveFinanceBudgetAction(input: unknown): Promise<ActionResult> {
  const parsed = financeBudgetSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid budget." };
  }
  const data = parsed.data;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const catId = data.category_id || null;
  const query = supabase
    .from("finance_budgets")
    .select("id")
    .eq("user_id", user.id)
    .eq("month_key", data.month_key);

  const { data: existing } = await (catId
    ? query.eq("category_id", catId)
    : query.is("category_id", null)
  ).maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from("finance_budgets")
      .update({
        budget_amount: data.budget_amount,
        alert_threshold_percent: data.alert_threshold_percent,
      })
      .eq("id", existing.id)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase.from("finance_budgets").insert({
      user_id: user.id,
      month_key: data.month_key,
      category_id: catId,
      budget_amount: data.budget_amount,
      alert_threshold_percent: data.alert_threshold_percent,
    });
    if (error) return { ok: false, error: error.message };
  }

  // If overall budget updated, optionally keep profile default synced if desired
  if (!catId) {
    await supabase
      .from("profiles")
      .update({ default_monthly_budget: data.budget_amount })
      .eq("id", user.id);
  }

  revalidatePath("/");
  revalidatePath("/finance");
  revalidatePath("/progress");
  return { ok: true, message: "Budget saved." };
}

export async function saveFinanceRecurringAction(input: unknown): Promise<ActionResult> {
  const parsed = financeRecurringSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid recurring entry." };
  }
  const data = parsed.data;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const payload = {
    type: data.type,
    title: data.title,
    amount: data.amount,
    category_id: data.category_id || null,
    account_id: data.account_id || null,
    payment_method: data.payment_method,
    frequency: data.frequency,
    day_of_month: data.day_of_month,
    next_due_date: data.next_due_date,
    auto_remind: data.auto_remind,
    is_active: data.is_active,
    note: data.note || null,
  };

  if (data.id) {
    const { error } = await supabase
      .from("finance_recurring")
      .update(payload)
      .eq("id", data.id)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase.from("finance_recurring").insert({
      ...payload,
      user_id: user.id,
    });
    if (error) return { ok: false, error: error.message };
  }

  revalidatePath("/finance");
  return { ok: true, message: "Recurring entry saved." };
}

export async function deleteFinanceRecurringAction(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const { error } = await supabase
    .from("finance_recurring")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/finance");
  return { ok: true, message: "Recurring item deleted." };
}

export async function logRecurringTransactionAction(recurringId: string, logDate: string): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Unauthorized" };

  const { data: rec, error: fetchErr } = await supabase
    .from("finance_recurring")
    .select("*")
    .eq("id", recurringId)
    .eq("user_id", user.id)
    .single();
  if (fetchErr || !rec) return { ok: false, error: "Recurring item not found." };

  const { error: txErr } = await supabase.from("finance_transactions").insert({
    user_id: user.id,
    category_id: rec.category_id,
    account_id: rec.account_id,
    recurring_id: rec.id,
    type: rec.type,
    amount: rec.amount,
    title: rec.title,
    payment_method: rec.payment_method,
    transaction_date: logDate,
    note: rec.note || `Logged from recurring (${rec.frequency})`,
    is_recurring_instance: true,
  });
  if (txErr) return { ok: false, error: txErr.message };

  const baseDate = parseISO(rec.next_due_date);
  const nextDate =
    rec.frequency === "weekly"
      ? addWeeks(baseDate, 1)
      : rec.frequency === "yearly"
        ? addYears(baseDate, 1)
        : addMonths(baseDate, 1);

  await supabase
    .from("finance_recurring")
    .update({
      last_logged_date: logDate,
      next_due_date: format(nextDate, "yyyy-MM-dd"),
    })
    .eq("id", rec.id)
    .eq("user_id", user.id);

  revalidatePath("/");
  revalidatePath("/finance");
  revalidatePath("/progress");
  return { ok: true, message: `Logged "${rec.title}" for ${logDate}.` };
}

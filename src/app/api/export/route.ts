import { NextResponse } from "next/server";
import { getApiUser } from "@/lib/auth";
import { escapeCsvCell } from "@/lib/utils";

export async function GET(request: Request) {
  const auth = await getApiUser();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const formatType = searchParams.get("format") ?? "json";
  const userId = auth.user.id;

  if (formatType === "finance-csv") {
    const [{ data: txs }, { data: cats }] = await Promise.all([
      auth.supabase
        .from("finance_transactions")
        .select("*")
        .eq("user_id", userId)
        .order("transaction_date", { ascending: false }),
      auth.supabase.from("finance_categories").select("id,name").eq("user_id", userId),
    ]);

    const catMap = new Map<string, string>((cats ?? []).map((c) => [c.id, c.name]));
    const header = ["Date", "Type", "Title", "Category", "Amount", "Payment Method", "Note"];
    const rows = (txs ?? []).map((t) => [
      t.transaction_date,
      t.type,
      t.title,
      (t.category_id && catMap.get(t.category_id)) || "Uncategorized",
      t.amount,
      t.payment_method,
      t.note ?? "",
    ]);

    const csv = [header, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\n");
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="finance-export-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }

  const [
    profile,
    challenges,
    categories,
    tasks,
    occurrences,
    completionLogs,
    focusSessions,
    learningLogs,
    dsaProblems,
    journalEntries,
    reviews,
    financeCategories,
    financeAccounts,
    financeTransactions,
    financeBudgets,
    financeRecurring,
  ] = await Promise.all([
    auth.supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    auth.supabase.from("challenges").select("*").eq("user_id", userId),
    auth.supabase.from("task_categories").select("*").eq("user_id", userId),
    auth.supabase.from("tasks").select("*").eq("user_id", userId),
    auth.supabase.from("task_occurrences").select("*").eq("user_id", userId),
    auth.supabase.from("task_completion_logs").select("*").eq("user_id", userId),
    auth.supabase.from("focus_sessions").select("*").eq("user_id", userId),
    auth.supabase.from("learning_logs").select("*").eq("user_id", userId),
    auth.supabase.from("dsa_problems").select("*").eq("user_id", userId),
    auth.supabase.from("journal_entries").select("*").eq("user_id", userId),
    auth.supabase.from("daily_reviews").select("*").eq("user_id", userId),
    auth.supabase.from("finance_categories").select("*").eq("user_id", userId),
    auth.supabase.from("finance_accounts").select("*").eq("user_id", userId),
    auth.supabase.from("finance_transactions").select("*").eq("user_id", userId),
    auth.supabase.from("finance_budgets").select("*").eq("user_id", userId),
    auth.supabase.from("finance_recurring").select("*").eq("user_id", userId),
  ]);

  const payload = {
    exported_at: new Date().toISOString(),
    app: "Strxs - Daily Task Tracker & Increase Efficiency",
    profile: profile.data,
    challenges: challenges.data ?? [],
    task_categories: categories.data ?? [],
    tasks: tasks.data ?? [],
    task_occurrences: occurrences.data ?? [],
    task_completion_logs: completionLogs.data ?? [],
    focus_sessions: focusSessions.data ?? [],
    learning_logs: learningLogs.data ?? [],
    dsa_problems: dsaProblems.data ?? [],
    journal_entries: journalEntries.data ?? [],
    daily_reviews: reviews.data ?? [],
    finance_categories: financeCategories.data ?? [],
    finance_accounts: financeAccounts.data ?? [],
    finance_transactions: financeTransactions.data ?? [],
    finance_budgets: financeBudgets.data ?? [],
    finance_recurring: financeRecurring.data ?? [],
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="change-myself-90-export-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}

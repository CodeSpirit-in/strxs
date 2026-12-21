"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Plus,
  Repeat,
  Search,
  Trash2,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteFinanceAccountAction,
  deleteFinanceCategoryAction,
  deleteFinanceRecurringAction,
  deleteFinanceTransactionAction,
  logRecurringTransactionAction,
  saveFinanceAccountAction,
  saveFinanceBudgetAction,
  saveFinanceCategoryAction,
  saveFinanceRecurringAction,
  saveFinanceTransactionAction,
} from "@/actions/finance";
import { shiftMonthKey } from "@/lib/date";
import { formatCurrency } from "@/lib/utils";
import type { MonthlyFinanceOverview } from "@/services/finance";
import type { FinanceType, PaymentMethod, RecurringFrequency } from "@/types/database";
import { PageTabsBar } from "@/components/shared/page-tabs";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DailySpendChart, MonthlyTrendChart } from "./finance-charts";

export function FinanceWorkspace({
  initialTab,
  todayStr,
  currency,
  currencySymbol,
  overview,
}: {
  initialTab: string;
  todayStr: string;
  currency: string;
  currencySymbol: string;
  overview: MonthlyFinanceOverview;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [txDialogOpen, setTxDialogOpen] = useState(false);

  // Transaction form state
  const [txType, setTxType] = useState<FinanceType>("expense");
  const [txAmount, setTxAmount] = useState("");
  const [txTitle, setTxTitle] = useState("");
  const [txCategoryId, setTxCategoryId] = useState("");
  const [txAccountId, setTxAccountId] = useState(
    overview.accounts.find((a) => a.is_default)?.id ?? overview.accounts[0]?.id ?? ""
  );
  const [txMethod, setTxMethod] = useState<PaymentMethod>("upi");
  const [txDate, setTxDate] = useState(todayStr);
  const [txNote, setTxNote] = useState("");
  const [savingTx, setSavingTx] = useState(false);

  // Filters
  const [filterType, setFilterType] = useState<"all" | "expense" | "income">("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Budget form state
  const [budgetAmount, setBudgetAmount] = useState(String(overview.overallBudget || 0));
  const [budgetThreshold, setBudgetThreshold] = useState(String(overview.budgetAlertThreshold || 80));
  const [savingBudget, setSavingBudget] = useState(false);

  // New Category form state
  const [catName, setCatName] = useState("");
  const [catType, setCatType] = useState<FinanceType>("expense");
  const [catLimit, setCatLimit] = useState("0");
  const [savingCat, setSavingCat] = useState(false);

  // New Account form state
  const [accName, setAccName] = useState("");
  const [accType, setAccType] = useState<"upi" | "cash" | "bank" | "card" | "wallet" | "savings">("upi");
  const [savingAcc, setSavingAcc] = useState(false);

  // Recurring form state
  const [recTitle, setRecTitle] = useState("");
  const [recAmount, setRecAmount] = useState("");
  const [recType, setRecType] = useState<FinanceType>("expense");
  const [recFreq, setRecFreq] = useState<RecurringFrequency>("monthly");
  const [recDueDate, setRecDueDate] = useState(todayStr);
  const [recCatId, setRecCatId] = useState("");
  const [savingRec, setSavingRec] = useState(false);

  const catMap = new Map(overview.categories.map((c) => [c.id, c]));
  const filteredCats = overview.categories.filter((c) => c.type === txType && c.is_active);
  const filteredTransactions = overview.transactions.filter((t) => {
    if (filterType !== "all" && t.type !== filterType) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const catName = (t.category_id && catMap.get(t.category_id)?.name.toLowerCase()) || "";
      return (
        t.title.toLowerCase().includes(q) ||
        catName.includes(q) ||
        (t.note ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  function switchMonth(delta: number) {
    const next = shiftMonthKey(overview.monthKey, delta);
    router.push(`/finance?month=${next}&tab=${activeTab}`);
  }

  function openAddTx(type: FinanceType) {
    setTxType(type);
    setTxAmount("");
    setTxTitle("");
    setTxNote("");
    setTxDate(todayStr);
    setTxCategoryId(overview.categories.find((c) => c.type === type && c.is_active)?.id ?? "");
    setTxDialogOpen(true);
  }

  async function handleSaveTransaction(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(txAmount);
    if (!amt || amt <= 0) {
      toast.error("Enter a valid amount greater than 0.");
      return;
    }
    if (!txTitle.trim()) {
      toast.error("Enter a short title or description.");
      return;
    }
    setSavingTx(true);
    try {
      const res = await saveFinanceTransactionAction({
        type: txType,
        amount: amt,
        title: txTitle.trim(),
        category_id: txCategoryId || null,
        account_id: txAccountId || null,
        payment_method: txMethod,
        transaction_date: txDate,
        tags: [],
        note: txNote.trim(),
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setTxDialogOpen(false);
      router.refresh();
    } finally {
      setSavingTx(false);
    }
  }

  async function handleSaveBudget(e: React.FormEvent) {
    e.preventDefault();
    setSavingBudget(true);
    try {
      const res = await saveFinanceBudgetAction({
        month_key: overview.monthKey,
        category_id: null,
        budget_amount: Number(budgetAmount || 0),
        alert_threshold_percent: Number(budgetThreshold || 80),
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      router.refresh();
    } finally {
      setSavingBudget(false);
    }
  }

  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catName.trim()) return;
    setSavingCat(true);
    try {
      const res = await saveFinanceCategoryAction({
        name: catName.trim(),
        type: catType,
        icon: "wallet",
        monthly_limit: Number(catLimit || 0),
        is_active: true,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setCatName("");
      setCatLimit("0");
      router.refresh();
    } finally {
      setSavingCat(false);
    }
  }

  async function handleSaveAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!accName.trim()) return;
    setSavingAcc(true);
    try {
      const res = await saveFinanceAccountAction({
        name: accName.trim(),
        account_type: accType,
        opening_balance: 0,
        is_default: overview.accounts.length === 0,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setAccName("");
      router.refresh();
    } finally {
      setSavingAcc(false);
    }
  }

  async function handleSaveRecurring(e: React.FormEvent) {
    e.preventDefault();
    if (!recTitle.trim() || !Number(recAmount)) {
      toast.error("Enter title and valid amount.");
      return;
    }
    setSavingRec(true);
    try {
      const res = await saveFinanceRecurringAction({
        type: recType,
        title: recTitle.trim(),
        amount: Number(recAmount),
        category_id: recCatId || null,
        payment_method: "upi",
        frequency: recFreq,
        day_of_month: Number(recDueDate.slice(8, 10)) || 1,
        next_due_date: recDueDate,
        auto_remind: true,
        is_active: true,
        note: "",
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setRecTitle("");
      setRecAmount("");
      router.refresh();
    } finally {
      setSavingRec(false);
    }
  }

  const remainingBudget = overview.overallBudget - overview.totalExpense;
  const isOver = overview.overallBudget > 0 && overview.totalExpense > overview.overallBudget;

  return (
    <div className="space-y-5">
      {/* Header + Month Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#202820]">
            Finance &amp; Monthly Kharcha
          </h1>
          <p className="text-xs sm:text-sm text-[#788378]">
            Track monthly spending, income, custom categories, recurring bills, and savings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-[#E5EBE5] bg-white p-1">
            <button
              type="button"
              onClick={() => switchMonth(-1)}
              className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-[#EAF5EC] cursor-pointer"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-2.5 text-xs font-semibold text-[#202820] tabular-nums min-w-[116px] text-center">
              {overview.monthLabel}
            </span>
            <button
              type="button"
              onClick={() => switchMonth(1)}
              className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-[#EAF5EC] cursor-pointer"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <Button size="sm" onClick={() => openAddTx("expense")}>
            <Plus className="h-4 w-4" />
            Add Expense
          </Button>
          <Button variant="secondary" size="sm" onClick={() => openAddTx("income")}>
            <ArrowDownLeft className="h-4 w-4" />
            Income
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Monthly Kharcha"
          value={formatCurrency(overview.totalExpense, currency, currencySymbol)}
          sublabel={
            overview.overallBudget > 0
              ? `${overview.budgetUsedPercent}% of budget`
              : `${overview.transactions.filter((t) => t.type === "expense").length} entries`
          }
          icon={<ArrowUpRight className="h-4.5 w-4.5" />}
          tone={isOver ? "danger" : overview.budgetUsedPercent >= overview.budgetAlertThreshold ? "warning" : "default"}
        />
        <StatCard
          label="Monthly Income"
          value={formatCurrency(overview.totalIncome, currency, currencySymbol)}
          sublabel={`${overview.transactions.filter((t) => t.type === "income").length} inflows`}
          icon={<ArrowDownLeft className="h-4.5 w-4.5" />}
        />
        <StatCard
          label="Net Savings"
          value={formatCurrency(overview.netSavings, currency, currencySymbol)}
          sublabel={overview.netSavings >= 0 ? "Income − Expenses" : "Deficit this month"}
          icon={<Wallet className="h-4.5 w-4.5" />}
          tone={overview.netSavings < 0 ? "danger" : "default"}
        />
        <StatCard
          label="Budget Left"
          value={
            overview.overallBudget > 0
              ? formatCurrency(Math.max(0, remainingBudget), currency, currencySymbol)
              : "No cap"
          }
          sublabel={
            isOver
              ? `Over by ${formatCurrency(Math.abs(remainingBudget), currency, currencySymbol)}`
              : `Target ${formatCurrency(overview.overallBudget, currency, currencySymbol)}`
          }
          tone={isOver ? "danger" : "default"}
        />
      </div>

      {/* Tab Menu */}
      <PageTabsBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        tabs={[
          { id: "overview", label: "Overview" },
          { id: "transactions", label: "Expenses & Income", badge: overview.transactions.length },
          { id: "budgets", label: "Budgets & Categories" },
          { id: "recurring", label: "Recurring", badge: overview.recurring.length || undefined },
          { id: "report", label: "Monthly Report" },
        ]}
      />

      {activeTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">Daily Spending — {overview.monthLabel}</CardTitle>
              <CardDescription>Real transactions recorded for each day of the month.</CardDescription>
            </CardHeader>
            <CardContent>
              <DailySpendChart data={overview.dailySpendSeries} currencySymbol={currencySymbol} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Category Breakdown</CardTitle>
              <CardDescription>Where your money went this month</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {overview.categoryBreakdown.length === 0 ? (
                <p className="text-xs text-[#788378] py-8 text-center">
                  No expenses logged for {overview.monthLabel} yet.
                </p>
              ) : (
                overview.categoryBreakdown.slice(0, 7).map((item) => (
                  <div key={item.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#202820] truncate">{item.name}</span>
                      <span
                        className={`font-semibold tabular-nums shrink-0 ${
                          item.isOverBudget ? "text-[#B84A4A]" : "text-[#347A4D]"
                        }`}
                      >
                        {formatCurrency(item.spent, currency, currencySymbol)}
                        {item.limit > 0 ? ` / ${formatCurrency(item.limit, currency, currencySymbol)}` : ""}
                      </span>
                    </div>
                    <Progress
                      value={
                        item.limit > 0
                          ? item.percent
                          : overview.totalExpense > 0
                            ? Math.round((item.spent / overview.totalExpense) * 100)
                            : 0
                      }
                      indicatorClassName={item.isOverBudget ? "bg-[#B84A4A]" : "bg-[#4F9D69]"}
                    />
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-3">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <div>
                <CardTitle className="text-base">Recent Entries</CardTitle>
                <CardDescription>Latest income &amp; expenses for {overview.monthLabel}</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setActiveTab("transactions")}>
                View all
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {overview.transactions.length === 0 ? (
                <EmptyState
                  icon={<Wallet className="h-5 w-5" />}
                  title="No entries yet this month"
                  description="Tap Add Expense or Income to start tracking your monthly kharcha."
                  action={
                    <Button size="sm" onClick={() => openAddTx("expense")}>
                      <Plus className="h-4 w-4" /> Add first expense
                    </Button>
                  }
                />
              ) : (
                overview.transactions.slice(0, 6).map((tx) => {
                  const cat = tx.category_id ? catMap.get(tx.category_id) : undefined;
                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#202820] truncate">{tx.title}</p>
                        <p className="text-[11px] text-[#788378] tabular-nums">
                          {tx.transaction_date} · {cat?.name ?? "Uncategorized"} ·{" "}
                          {tx.payment_method.toUpperCase()}
                        </p>
                      </div>
                      <span
                        className={`text-sm font-semibold tabular-nums shrink-0 ${
                          tx.type === "income" ? "text-[#347A4D]" : "text-[#202820]"
                        }`}
                      >
                        {tx.type === "income" ? "+" : "−"}
                        {formatCurrency(Number(tx.amount), currency, currencySymbol)}
                      </span>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "transactions" && (
        <Card>
          <CardHeader className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <CardTitle className="text-base">All Transactions ({filteredTransactions.length})</CardTitle>
                <CardDescription>{overview.monthLabel}</CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" asChild>
                  <a href="/api/export?format=finance-csv">
                    <Download className="h-3.5 w-3.5" /> CSV
                  </a>
                </Button>
                <Button size="sm" onClick={() => openAddTx("expense")}>
                  <Plus className="h-4 w-4" /> Add Expense
                </Button>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8d988d]" />
                <Input
                  placeholder="Search title, category, or note..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 h-9"
                />
              </div>
              <div className="flex items-center gap-1 rounded-xl border border-[#E5EBE5] bg-[#F7FAF7] p-1">
                {(["all", "expense", "income"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilterType(f)}
                    className={`rounded-lg px-3 py-1 text-xs font-medium capitalize cursor-pointer ${
                      filterType === f ? "bg-white text-[#347A4D] shadow-sm font-semibold" : "text-[#788378]"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {filteredTransactions.length === 0 ? (
              <EmptyState
                icon={<Wallet className="h-5 w-5" />}
                title="No matching transactions"
                description="Try changing your search filter or add a new expense/income entry."
              />
            ) : (
              filteredTransactions.map((tx) => {
                const cat = tx.category_id ? catMap.get(tx.category_id) : undefined;
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E5EBE5] bg-white px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-semibold text-[#202820]">{tx.title}</p>
                        <Badge variant={tx.type === "income" ? "default" : "outline"}>
                          {cat?.name ?? "Uncategorized"}
                        </Badge>
                        {tx.is_recurring_instance && <Badge variant="neutral">Recurring</Badge>}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#788378] tabular-nums">
                        {tx.transaction_date} · {tx.payment_method.toUpperCase()}
                        {tx.note ? ` · ${tx.note}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-sm font-semibold tabular-nums ${
                          tx.type === "income" ? "text-[#347A4D]" : "text-[#202820]"
                        }`}
                      >
                        {tx.type === "income" ? "+" : "−"}
                        {formatCurrency(Number(tx.amount), currency, currencySymbol)}
                      </span>
                      <Button
                        variant="ghost"
                        size="iconSm"
                        onClick={async () => {
                          const res = await deleteFinanceTransactionAction(tx.id);
                          if (res.ok) {
                            toast.success("Deleted.");
                            router.refresh();
                          }
                        }}
                        aria-label="Delete transaction"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[#B84A4A]" />
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "budgets" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Monthly Overall Budget</CardTitle>
              <CardDescription>Customize target spending limit for {overview.monthLabel}.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveBudget} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="budget_amt">Monthly budget ({currencySymbol})</Label>
                    <Input
                      id="budget_amt"
                      type="number"
                      min={0}
                      step="100"
                      value={budgetAmount}
                      onChange={(e) => setBudgetAmount(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="budget_thr">Alert threshold (%)</Label>
                    <Input
                      id="budget_thr"
                      type="number"
                      min={10}
                      max={100}
                      value={budgetThreshold}
                      onChange={(e) => setBudgetThreshold(e.target.value)}
                    />
                  </div>
                </div>
                <Button type="submit" disabled={savingBudget}>
                  {savingBudget ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Save Budget
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Wallets &amp; Accounts</CardTitle>
              <CardDescription>Add your own UPI, bank, cash, or card accounts.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <form onSubmit={handleSaveAccount} className="flex gap-2">
                <Input
                  placeholder="Account name (e.g., PhonePe)"
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  className="flex-1"
                />
                <select
                  value={accType}
                  onChange={(e) => setAccType(e.target.value as typeof accType)}
                  className="h-10 rounded-xl border border-[#E5EBE5] bg-white px-2.5 text-xs"
                >
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="bank">Bank</option>
                  <option value="card">Card</option>
                  <option value="savings">Savings</option>
                </select>
                <Button type="submit" size="sm" disabled={savingAcc} className="h-10">
                  Add
                </Button>
              </form>
              <div className="space-y-1.5">
                {overview.accounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="flex items-center justify-between rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-[#202820]">{acc.name}</span>
                      <Badge variant="outline" className="ml-2 uppercase text-[10px]">
                        {acc.account_type}
                      </Badge>
                    </div>
                    <Button
                      variant="ghost"
                      size="iconSm"
                      onClick={async () => {
                        await deleteFinanceAccountAction(acc.id);
                        router.refresh();
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[#B84A4A]" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">Custom Finance Categories</CardTitle>
              <CardDescription>Create or remove expense/income categories and set monthly caps.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleSaveCategory} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <Input
                  placeholder="Category name"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                />
                <select
                  value={catType}
                  onChange={(e) => setCatType(e.target.value as FinanceType)}
                  className="h-10 rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm"
                >
                  <option value="expense">Expense</option>
                  <option value="income">Income</option>
                </select>
                <Input
                  type="number"
                  min={0}
                  placeholder={`Monthly limit (${currencySymbol})`}
                  value={catLimit}
                  onChange={(e) => setCatLimit(e.target.value)}
                />
                <Button type="submit" disabled={savingCat}>
                  <Plus className="h-4 w-4" /> Add Category
                </Button>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {overview.categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#202820] truncate">{cat.name}</p>
                      <p className="text-[11px] text-[#788378] capitalize">
                        {cat.type}
                        {cat.monthly_limit > 0
                          ? ` · Limit ${formatCurrency(Number(cat.monthly_limit), currency, currencySymbol)}`
                          : ""}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="iconSm"
                      onClick={async () => {
                        await deleteFinanceCategoryAction(cat.id);
                        router.refresh();
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[#B84A4A]" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "recurring" && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">Add Recurring Bill / Income</CardTitle>
              <CardDescription>Track rent, Wi-Fi, gym fees, recharge, salary, or allowance.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveRecurring} className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    value={recType}
                    onChange={(e) => setRecType(e.target.value as FinanceType)}
                    className="h-10 rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm"
                  >
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                  </select>
                  <select
                    value={recFreq}
                    onChange={(e) => setRecFreq(e.target.value as RecurringFrequency)}
                    className="h-10 rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="weekly">Weekly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
                <Input
                  placeholder="Title (e.g., Hostel Rent, Gym Fee)"
                  value={recTitle}
                  onChange={(e) => setRecTitle(e.target.value)}
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <Input
                    type="number"
                    min={1}
                    placeholder={`Amount (${currencySymbol})`}
                    value={recAmount}
                    onChange={(e) => setRecAmount(e.target.value)}
                  />
                  <Input
                    type="date"
                    value={recDueDate}
                    onChange={(e) => setRecDueDate(e.target.value)}
                  />
                </div>
                <select
                  value={recCatId}
                  onChange={(e) => setRecCatId(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm"
                >
                  <option value="">Select category</option>
                  {overview.categories
                    .filter((c) => c.type === recType)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
                <Button type="submit" className="w-full" disabled={savingRec}>
                  {savingRec ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Save Recurring Item
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle className="text-base">Scheduled Recurring Items</CardTitle>
              <CardDescription>Click Log Now to record a payment and advance next due date.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {overview.recurring.length === 0 ? (
                <EmptyState
                  icon={<Repeat className="h-5 w-5" />}
                  title="No recurring items yet"
                  description="Add fixed monthly expenses like rent, gym, or subscriptions."
                />
              ) : (
                overview.recurring.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] p-3.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-[#202820]">{r.title}</p>
                        <Badge variant="outline" className="capitalize">{r.frequency}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-[#788378] tabular-nums">
                        {formatCurrency(Number(r.amount), currency, currencySymbol)} · Next due:{" "}
                        {r.next_due_date}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          const res = await logRecurringTransactionAction(r.id, todayStr);
                          if (res.ok) {
                            toast.success(res.message);
                            router.refresh();
                          } else {
                            toast.error(res.error);
                          }
                        }}
                      >
                        Log Now
                      </Button>
                      <Button
                        size="iconSm"
                        variant="ghost"
                        onClick={async () => {
                          await deleteFinanceRecurringAction(r.id);
                          router.refresh();
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[#B84A4A]" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "report" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="text-base">6-Month Income vs Kharcha Trend</CardTitle>
                <CardDescription>Compare monthly cash flow across time.</CardDescription>
              </div>
              <Button variant="outline" size="sm" asChild>
                <a href="/api/export?format=finance-csv">
                  <Download className="h-3.5 w-3.5" /> Export CSV
                </a>
              </Button>
            </CardHeader>
            <CardContent>
              <MonthlyTrendChart data={overview.monthlyTrendSeries} currencySymbol={currencySymbol} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Payment Methods</CardTitle>
              <CardDescription>{overview.monthLabel} expenses by mode</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {overview.paymentBreakdown.length === 0 ? (
                <p className="text-xs text-[#788378] py-8 text-center">No expense data yet.</p>
              ) : (
                overview.paymentBreakdown.map((pm) => (
                  <div key={pm.method} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#202820]">{pm.method}</span>
                      <span className="tabular-nums text-[#347A4D]">
                        {formatCurrency(pm.amount, currency, currencySymbol)}
                      </span>
                    </div>
                    <Progress
                      value={
                        overview.totalExpense > 0
                          ? Math.round((pm.amount / overview.totalExpense) * 100)
                          : 0
                      }
                    />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Quick Add Transaction Dialog */}
      <Dialog open={txDialogOpen} onOpenChange={setTxDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{txType === "expense" ? "Add Expense" : "Add Income"}</DialogTitle>
            <DialogDescription>Saved immediately to your private Supabase finance ledger.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveTransaction} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F0F4F0] p-1">
              {(["expense", "income"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTxType(t);
                    setTxCategoryId(
                      overview.categories.find((c) => c.type === t && c.is_active)?.id ?? ""
                    );
                  }}
                  className={`rounded-lg py-2 text-xs font-semibold capitalize cursor-pointer ${
                    txType === t ? "bg-white text-[#347A4D] shadow-sm" : "text-[#788378]"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="tx_amount">Amount ({currencySymbol})</Label>
                <Input
                  id="tx_amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="0"
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tx_date">Date</Label>
                <Input
                  id="tx_date"
                  type="date"
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tx_title">Title / Item</Label>
              <Input
                id="tx_title"
                placeholder={txType === "expense" ? "e.g., Groceries, Metro, Lunch" : "e.g., Salary, Allowance"}
                value={txTitle}
                onChange={(e) => setTxTitle(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="tx_cat">Category</Label>
                <select
                  id="tx_cat"
                  value={txCategoryId}
                  onChange={(e) => setTxCategoryId(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm"
                >
                  <option value="">Uncategorized</option>
                  {filteredCats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tx_method">Payment Mode</Label>
                <select
                  id="tx_method"
                  value={txMethod}
                  onChange={(e) => setTxMethod(e.target.value as PaymentMethod)}
                  className="flex h-10 w-full rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm"
                >
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="bank">Bank Transfer</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            {overview.accounts.length > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="tx_acc">Account / Wallet</Label>
                <select
                  id="tx_acc"
                  value={txAccountId}
                  onChange={(e) => setTxAccountId(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-[#E5EBE5] bg-white px-3 text-sm"
                >
                  {overview.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="tx_note">Note (optional)</Label>
              <Input
                id="tx_note"
                placeholder="Optional detail..."
                value={txNote}
                onChange={(e) => setTxNote(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTxDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingTx}>
                {savingTx ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Save {txType === "expense" ? "Expense" : "Income"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

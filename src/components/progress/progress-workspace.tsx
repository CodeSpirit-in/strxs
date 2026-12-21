"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Award, BookOpen, CheckCircle2, Flame, Settings, Target, Wallet } from "lucide-react";
import type { ProgressAnalyticsResult } from "@/services/analytics";
import { formatCurrency, formatMinutesCompact } from "@/lib/utils";
import { PageTabsBar } from "@/components/shared/page-tabs";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";

function getHeatmapColor(rate: number, totalTasks: number, missedTasks: number): string {
  if (totalTasks === 0) return "bg-[#EEF2EE] border-[#E5EBE5]";
  if (rate === 0 && missedTasks > 0) return "bg-[#F6DFDF] border-[#E6B8B8]";
  if (rate === 0) return "bg-[#FDF6E7] border-[#F0DCAF]";
  if (rate < 40) return "bg-[#D5EBD9] border-[#C1E0C6]";
  if (rate < 70) return "bg-[#9DD0A8] border-[#86C294]";
  if (rate < 90) return "bg-[#60B077] border-[#4F9D69]";
  return "bg-[#347A4D] border-[#2A663F]";
}

export function ProgressWorkspace({
  initialTab,
  analytics,
  currency,
  currencySymbol,
}: {
  initialTab: string;
  analytics: ProgressAnalyticsResult;
  currency: string;
  currencySymbol: string;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState(initialTab);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#202820]">
            Progress &amp; 90-Day Analytics
          </h1>
          <p className="text-xs sm:text-sm text-[#788378]">
            {analytics.startDate} to {analytics.endDate} · Real data from your Supabase records.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-xl border border-[#E5EBE5] bg-white p-1 self-start">
          {([7, 30, 90] as const).map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => router.push(`/progress?range=${days}&tab=${activeTab}`)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                analytics.rangeDays === days
                  ? "bg-[#4F9D69] text-white"
                  : "text-[#586458] hover:bg-[#EAF5EC]"
              }`}
            >
              {days}d
            </button>
          ))}
        </div>
      </div>

      {/* 4 Distinct Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Task Completion Rate"
          value={`${analytics.taskCompletionRate}%`}
          sublabel={`${analytics.totalMissedTasks} tasks marked missed`}
          icon={<CheckCircle2 className="h-4.5 w-4.5" />}
        />
        <StatCard
          label="Days Completed (≥80%)"
          value={`${analytics.daysCompletedCount}`}
          sublabel={`Out of ${analytics.rangeDays}-day window`}
          icon={<Award className="h-4.5 w-4.5" />}
        />
        <StatCard
          label="Habit Consistency"
          value={`${analytics.habitConsistencyRate}%`}
          sublabel={`Best streak: ${analytics.bestStreak}d`}
          icon={<Flame className="h-4.5 w-4.5" />}
        />
        <StatCard
          label="Learning Target Hit"
          value={`${analytics.learningTargetAchievementRate}%`}
          sublabel={`${analytics.totalLearningHours}h studied · ${analytics.totalDsaSolved} DSA`}
          icon={<Target className="h-4.5 w-4.5" />}
        />
      </div>

      <PageTabsBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        tabs={[
          { id: "heatmap", label: "Calendar Heatmap" },
          { id: "streaks", label: "Streak & Restart Analysis", badge: analytics.totalStreakBreaks || undefined },
          { id: "habits", label: "Habits & Discipline" },
          { id: "learning", label: "Learning & DSA" },
          { id: "finance", label: "Finance Snapshot" },
        ]}
      />

      {activeTab === "heatmap" && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{analytics.rangeDays}-Day Consistency Heatmap</CardTitle>
              <CardDescription>
                Hover or tap any day to inspect completion rate. Missed days remain clearly visible.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {analytics.heatmap.map((pt) => (
                  <div
                    key={pt.date}
                    title={`${pt.date}: ${pt.completionRate}% (${pt.completedTasks}/${pt.totalTasks} tasks)${pt.streakBreakReasons.length > 0 ? " • " + pt.streakBreakReasons.join("; ") : ""}`}
                    className={`h-6 w-6 sm:h-7 sm:w-7 rounded-md border transition-transform hover:scale-110 ${getHeatmapColor(
                      pt.completionRate,
                      pt.totalTasks,
                      pt.missedTasks
                    )}`}
                  />
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#788378]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-sm bg-[#EEF2EE] border border-[#E5EBE5]" /> No tasks
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-sm bg-[#F6DFDF] border border-[#E6B8B8]" /> Missed
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-sm bg-[#D5EBD9] border border-[#C1E0C6]" /> Low
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-sm bg-[#60B077] border border-[#4F9D69]" /> Good
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-sm bg-[#347A4D] border border-[#2A663F]" /> 90–100%
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Completion Rate Trend</CardTitle>
              <CardDescription>Daily/weekly routine completion percentage</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics.weeklyTrend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE5" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#788378" }} axisLine={{ stroke: "#E5EBE5" }} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "#788378" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#fff", border: "1px solid #E5EBE5", borderRadius: "12px", fontSize: "12px" }}
                      formatter={(val) => [`${val}%`, "Completion"]}
                    />
                    <Line type="monotone" dataKey="completionRate" stroke="#4F9D69" strokeWidth={2.5} dot={{ r: 3, fill: "#347A4D" }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "streaks" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Active Streak Rule</CardDescription>
                <CardTitle className="text-base capitalize">
                  {analytics.streakRuleMode.replace("_", " ")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs text-[#586458]">
                <p>
                  {analytics.streakRuleMode === "completion_percent" &&
                    `Day passes when completion ≥ ${analytics.streakThresholdPercent}%.`}
                  {analytics.streakRuleMode === "critical_tasks" &&
                    "Day passes when ALL non-negotiable tasks are completed."}
                  {analytics.streakRuleMode === "both" &&
                    `Strict: ≥ ${analytics.streakThresholdPercent}% completion AND all non-negotiable tasks done.`}
                </p>
                <Button variant="outline" size="sm" asChild>
                  <Link href="/settings?tab=plan">
                    <Settings className="h-3.5 w-3.5" /> Configure Rules
                  </Link>
                </Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Streak Health</CardDescription>
                <CardTitle className="text-2xl tabular-nums text-[#347A4D]">
                  {analytics.currentStreak}d current
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-[#586458] tabular-nums">
                Best: <strong>{analytics.bestStreak}d</strong> · Breaks in window:{" "}
                <strong>{analytics.totalStreakBreaks}</strong>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Last Streak Break</CardDescription>
                <CardTitle className="text-base">
                  {analytics.lastStreakBreak ? analytics.lastStreakBreak.date : "No breaks!"}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-[#788378]">
                {analytics.lastStreakBreak
                  ? analytics.lastStreakBreak.reasons.slice(0, 2).join(" · ")
                  : "Keep your non-negotiables completed to protect your streak."}
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Today&apos;s Non-Negotiable Tasks</CardTitle>
                <CardDescription>Tasks that can break or trigger your streak restart rule tonight.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {analytics.criticalTasksToday.length === 0 ? (
                  <p className="text-xs text-[#788378] py-4">
                    No tasks marked as Streak-Critical yet. Pick them in{" "}
                    <Link href="/settings?tab=plan" className="text-[#347A4D] underline">
                      Settings → Plan &amp; Rules
                    </Link>{" "}
                    or when editing any task.
                  </p>
                ) : (
                  analytics.criticalTasksToday.map((ct) => (
                    <div
                      key={ct.occurrenceId}
                      className="flex items-center justify-between rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Badge variant="outline">{ct.categoryCode}</Badge>
                        <span className="font-semibold text-[#202820] truncate">{ct.title}</span>
                      </div>
                      <Badge
                        variant={
                          ct.status === "completed"
                            ? "default"
                            : ct.status === "missed"
                              ? "danger"
                              : "warning"
                        }
                      >
                        {ct.status === "completed" ? "Safe" : ct.status === "missed" ? "Missed" : "Pending"}
                      </Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Root-Cause Analysis (What Broke Streaks)</CardTitle>
                <CardDescription>Ranked tasks responsible for missed/broken streak days</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {analytics.streakBreakCauses.length === 0 ? (
                  <p className="text-xs text-[#788378] py-4">
                    No streak-breaking task patterns recorded in this window yet.
                  </p>
                ) : (
                  analytics.streakBreakCauses.slice(0, 8).map((cause) => (
                    <div
                      key={`${cause.categoryCode}-${cause.taskTitle}`}
                      className="rounded-xl border border-[#f0d1d1] bg-[#FDF8F8] px-3.5 py-2.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#202820] truncate">
                          [{cause.categoryCode}] {cause.taskTitle}
                        </span>
                        <Badge variant="danger">{cause.breakCount}x missed</Badge>
                      </div>
                      <p className="text-[11px] text-[#788378] tabular-nums">
                        Dates: {cause.missedDates.join(", ")}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {activeTab === "habits" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">Category Consistency Breakdown</CardTitle>
              <CardDescription>How consistently each P1–P5 &amp; S1–S5 category was completed</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3.5">
              {analytics.habitBreakdown.length === 0 ? (
                <p className="text-xs text-[#788378] py-6 text-center">No task history recorded in this period yet.</p>
              ) : (
                analytics.habitBreakdown.map((h) => (
                  <div key={h.code} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{h.code}</Badge>
                        <span className="text-[#586458] tabular-nums">
                          {h.completed} / {h.total} tasks
                        </span>
                      </div>
                      <span className="font-semibold text-[#347A4D] tabular-nums">{h.rate}%</span>
                    </div>
                    <Progress value={h.rate} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Key Wellness Metrics</CardTitle>
              <CardDescription>Measured over last {analytics.rangeDays} days</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                { label: "Exercise Consistency", value: `${analytics.exerciseConsistencyRate}%` },
                { label: "Sleep Routine Consistency", value: `${analytics.sleepConsistencyRate}%` },
                { label: "Total Meditation", value: formatMinutesCompact(analytics.totalMeditationMinutes) },
                { label: "Best Streak (≥80%/day)", value: `${analytics.bestStreak} days` },
                { label: "Total Missed Tasks", value: String(analytics.totalMissedTasks) },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] px-3.5 py-2.5 text-xs"
                >
                  <span className="text-[#586458]">{row.label}</span>
                  <span className="font-semibold text-[#202820] tabular-nums">{row.value}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "learning" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BookOpen className="h-4 w-4 text-[#4F9D69]" />
                Learning Hours Trend
              </CardTitle>
              <CardDescription>Total {analytics.totalLearningHours} hours logged</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.weeklyTrend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE5" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#788378" }} axisLine={{ stroke: "#E5EBE5" }} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "#788378" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}h`} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#fff", border: "1px solid #E5EBE5", borderRadius: "12px", fontSize: "12px" }}
                    />
                    <Bar dataKey="learningHours" name="Hours" fill="#4F9D69" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">DSA Problems Solved</CardTitle>
              <CardDescription>Total {analytics.totalDsaSolved} problems solved</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.weeklyTrend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE5" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#788378" }} axisLine={{ stroke: "#E5EBE5" }} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#788378" }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#fff", border: "1px solid #E5EBE5", borderRadius: "12px", fontSize: "12px" }}
                    />
                    <Bar dataKey="dsaSolved" name="Solved" fill="#347A4D" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "finance" && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Wallet className="h-4 w-4 text-[#4F9D69]" />
                {analytics.financeSummary.monthLabel} Finance Summary
              </CardTitle>
              <CardDescription>Monthly spending vs income and top expense categories</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/finance">Open Finance</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <div className="rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] p-3.5">
                <p className="text-xs text-[#788378]">Total Kharcha</p>
                <p className="mt-1 text-lg font-bold tabular-nums">
                  {formatCurrency(analytics.financeSummary.totalSpent, currency, currencySymbol)}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] p-3.5">
                <p className="text-xs text-[#788378]">Total Income</p>
                <p className="mt-1 text-lg font-bold text-[#347A4D] tabular-nums">
                  {formatCurrency(analytics.financeSummary.totalIncome, currency, currencySymbol)}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5EBE5] bg-[#FAFCFA] p-3.5">
                <p className="text-xs text-[#788378]">Budget</p>
                <p className="mt-1 text-lg font-bold tabular-nums">
                  {formatCurrency(analytics.financeSummary.budget, currency, currencySymbol)}
                </p>
              </div>
            </div>
            <div className="space-y-2">
              {analytics.financeSummary.topCategories.map((c) => (
                <div key={c.name} className="flex items-center justify-between text-xs rounded-xl border border-[#E5EBE5] px-3.5 py-2.5">
                  <span className="font-medium text-[#202820]">{c.name}</span>
                  <span className="font-semibold text-[#347A4D] tabular-nums">
                    {formatCurrency(c.amount, currency, currencySymbol)}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

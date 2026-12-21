"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export function DailySpendChart({
  data,
  currencySymbol,
}: {
  data: Array<{ day: string; expense: number; income: number }>;
  currencySymbol: string;
}) {
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 6, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE5" vertical={false} />
          <XAxis
            dataKey="day"
            tick={{ fontSize: 10, fill: "#788378" }}
            axisLine={{ stroke: "#E5EBE5" }}
            tickLine={false}
            interval={2}
          />
          <YAxis
            tick={{ fontSize: 10, fill: "#788378" }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `${currencySymbol}${v}`}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#FFFFFF",
              border: "1px solid #E5EBE5",
              borderRadius: "12px",
              fontSize: "12px",
            }}
            formatter={(val) => [`${currencySymbol}${Number(val ?? 0).toLocaleString("en-IN")}`, ""]}
          />
          <Bar dataKey="expense" name="Expense" fill="#4F9D69" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MonthlyTrendChart({
  data,
  currencySymbol,
}: {
  data: Array<{ monthKey: string; label: string; expense: number; income: number }>;
  currencySymbol: string;
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE5" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: "#788378" }}
            axisLine={{ stroke: "#E5EBE5" }}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 10, fill: "#788378" }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `${currencySymbol}${v}`}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#FFFFFF",
              border: "1px solid #E5EBE5",
              borderRadius: "12px",
              fontSize: "12px",
            }}
            formatter={(val) => [`${currencySymbol}${Number(val ?? 0).toLocaleString("en-IN")}`, ""]}
          />
          <Bar dataKey="income" name="Income" fill="#A6D4B3" radius={[5, 5, 0, 0]} />
          <Bar dataKey="expense" name="Expense" fill="#347A4D" radius={[5, 5, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

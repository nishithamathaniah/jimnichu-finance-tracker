"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatMoney } from "@/lib/format";

export function BudgetVsActualChart({
  data,
}: {
  data: { month: string; budget: number; actual: number }[];
}) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ left: 8, right: 8 }}>
        <CartesianGrid vertical={false} stroke="var(--gridline)" />
        <XAxis
          dataKey="month"
          tick={{ fill: "var(--ink-muted)", fontSize: 12 }}
          axisLine={{ stroke: "var(--baseline)" }}
          tickLine={false}
        />
        <YAxis
          tickFormatter={(v) => formatMoney(v)}
          tick={{ fill: "var(--ink-muted)", fontSize: 12 }}
          axisLine={{ stroke: "var(--baseline)" }}
          tickLine={false}
          width={70}
        />
        <Tooltip
          cursor={{ fill: "var(--border)" }}
          formatter={(value) => formatMoney(Number(value ?? 0), true)}
          contentStyle={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            color: "var(--ink-primary)",
          }}
          labelStyle={{ color: "var(--ink-secondary)" }}
        />
        <Legend
          wrapperStyle={{ fontSize: 12, color: "var(--ink-secondary)" }}
          iconType="circle"
          iconSize={8}
        />
        <Bar dataKey="budget" name="Budgeted bills" fill="var(--series-3)" radius={[4, 4, 0, 0]} maxBarSize={24} />
        <Bar dataKey="actual" name="Actual spend" fill="var(--series-2)" radius={[4, 4, 0, 0]} maxBarSize={24} />
      </BarChart>
    </ResponsiveContainer>
  );
}

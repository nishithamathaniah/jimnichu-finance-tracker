"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatMoney } from "@/lib/format";
import { REPORT_GROUP_SERIES, type ReportGroup } from "@/lib/constants";

export function CategoryBreakdownChart({
  data,
}: {
  data: { group: string; amount: number }[];
}) {
  const sorted = [...data].sort((a, b) => b.amount - a.amount);

  if (sorted.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-[var(--ink-muted)]">
        No expenses recorded this month yet.
      </p>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={Math.max(180, sorted.length * 40)}>
      <BarChart data={sorted} layout="vertical" margin={{ left: 8, right: 24 }}>
        <CartesianGrid horizontal={false} stroke="var(--gridline)" />
        <XAxis
          type="number"
          tickFormatter={(v) => formatMoney(v)}
          tick={{ fill: "var(--ink-muted)", fontSize: 12 }}
          axisLine={{ stroke: "var(--baseline)" }}
          tickLine={false}
        />
        <YAxis
          type="category"
          dataKey="group"
          width={110}
          tick={{ fill: "var(--ink-secondary)", fontSize: 12 }}
          axisLine={{ stroke: "var(--baseline)" }}
          tickLine={false}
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
        <Bar dataKey="amount" radius={[0, 4, 4, 0]} maxBarSize={24}>
          {sorted.map((entry) => (
            <Cell
              key={entry.group}
              fill={`var(--series-${REPORT_GROUP_SERIES[entry.group as ReportGroup]?.slot ?? 8})`}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

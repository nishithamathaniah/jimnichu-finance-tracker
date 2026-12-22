import { formatMoney } from "@/lib/format";
import type { CategoryBudgetStatus } from "@/lib/budgets";

// Status color follows how much of the month is left to spend, not a
// category identity — reserved status colors (good/warning/serious/
// critical), never a categorical hue, since this is a state, not a
// series. Thresholds: plenty left, getting tight, nearly gone, over.
function statusColor(remaining: number, budget: number): string {
  if (budget <= 0) return "var(--baseline)";
  const fraction = remaining / budget;
  if (fraction < 0) return "var(--status-critical)";
  if (fraction <= 0.15) return "var(--status-serious)";
  if (fraction <= 0.4) return "var(--status-warning)";
  return "var(--status-good)";
}

// One row per budgeted category: the number that matters (what's left
// to spend this month) stated directly, a thin meter for the at-a-glance
// shape, and the budget total as a quiet sub-label — never the raw
// account balance, which is a different number entirely.
export function BudgetMeter({ categories }: { categories: CategoryBudgetStatus[] }) {
  if (categories.length === 0) return null;

  return (
    <ul className="divide-y divide-[var(--border)]">
      {categories.map((c) => {
        const color = statusColor(c.remaining, c.monthlyBudget);
        const pct = c.monthlyBudget > 0 ? Math.min(Math.max(c.remaining / c.monthlyBudget, 0), 1) * 100 : 0;
        return (
          <li key={c.categoryId} className="py-3">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm text-[var(--ink-primary)]">{c.name}</p>
              <p
                className="text-sm font-semibold tabular-nums"
                style={{ color: c.remaining < 0 ? "var(--status-critical)" : "var(--ink-primary)" }}
              >
                {c.remaining < 0 ? "Over by " : ""}
                {formatMoney(Math.abs(c.remaining), true)}
                {c.remaining >= 0 && <span className="ml-1 font-normal text-[var(--ink-muted)]">left</span>}
              </p>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--gridline)]">
              <div
                className="h-full rounded-full transition-[width]"
                style={{ width: `${Math.max(pct, 2)}%`, background: color }}
              />
            </div>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              {formatMoney(c.spent, true)} of {formatMoney(c.monthlyBudget, true)} spent
            </p>
          </li>
        );
      })}
    </ul>
  );
}

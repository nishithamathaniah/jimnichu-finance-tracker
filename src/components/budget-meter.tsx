import { formatMoney } from "@/lib/format";
import type { CategoryBudgetStatus } from "@/lib/budgets";

// A quiet visual identifier per category — not load-bearing, just
// warmth. Falls back to a plain dot for anything not listed.
const CATEGORY_ICON: Record<string, string> = {
  "Church Giving": "⛪",
  "Pastor Giving": "🙏",
  Rent: "🏠",
  "Cleaning Lady": "🧹",
  Food: "🍽️",
  "Car Cleaning": "🚙",
  "Transport (Fuel & Toll)": "⛽",
  "Leisure / Shopping": "🛍️",
  "Other / Miscellaneous": "📋",
};

// Status color follows how much of the budget is used, not a category
// identity — reserved status colors (good/warning/serious/critical),
// never a categorical hue, since this is a state, not a series.
function statusColor(spentFraction: number): string {
  if (spentFraction > 1) return "var(--status-critical)";
  if (spentFraction >= 0.85) return "var(--status-serious)";
  if (spentFraction >= 0.6) return "var(--status-warning)";
  return "var(--status-good)";
}

// One row per budgeted category. The bar fills as you SPEND — empty at
// the start of the month, full at the budget, overflowing (and red)
// past it — because a bar that starts full and drains reads as "this
// is already used up" before a rupee has moved.
export function BudgetMeter({ categories }: { categories: CategoryBudgetStatus[] }) {
  if (categories.length === 0) return null;

  return (
    <ul className="divide-y divide-[var(--border)]">
      {categories.map((c) => {
        const spentFraction = c.monthlyBudget > 0 ? c.spent / c.monthlyBudget : 0;
        const color = statusColor(spentFraction);
        const pct = Math.min(Math.max(spentFraction, 0), 1) * 100;
        return (
          <li key={c.categoryId} className="flex items-center gap-3 py-3">
            <span className="text-xl leading-none" aria-hidden>
              {CATEGORY_ICON[c.name] ?? "●"}
            </span>
            <div className="min-w-0 flex-1">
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
                  style={{ width: `${Math.max(pct, c.spent > 0 ? 2 : 0)}%`, background: color }}
                />
              </div>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                {formatMoney(c.spent, true)} of {formatMoney(c.monthlyBudget, true)} spent
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

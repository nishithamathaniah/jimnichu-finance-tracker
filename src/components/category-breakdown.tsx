import { formatMoney } from "@/lib/format";
import { CHART_SERIES } from "@/lib/constants";

export type BreakdownItem = {
  id: string;
  name: string;
  amount: number;
  /** Extra context shown under the name, e.g. "due in 3 days". */
  note?: string;
};

// A single account's money, broken into what it's earmarked for. One
// slim stacked bar for the at-a-glance shape, a plain list underneath
// for the exact figures — kept to this because a person checking "can I
// spend this" wants an answer in one glance, not a report.
export function CategoryBreakdown({
  items,
  remainderLabel,
  remainderAmount,
  total,
}: {
  items: BreakdownItem[];
  remainderLabel: string;
  remainderAmount: number;
  total: number;
}) {
  // Color is keyed by each item's position in the full list, so the bar
  // (which drops zero-amount items to avoid a row of slivers) and the
  // list below (which keeps every item) always agree on which color
  // means which category.
  const colorOf = (i: number) => `var(--series-${CHART_SERIES[i % CHART_SERIES.length].slot})`;
  const positiveTotal = Math.max(total, items.reduce((s, i) => s + i.amount, 0) + Math.max(remainderAmount, 0));
  const segments = [
    ...items.map((item, i) => ({ ...item, color: colorOf(i) })).filter((item) => item.amount > 0),
    ...(remainderAmount > 0
      ? [{ id: "__remainder", name: remainderLabel, amount: remainderAmount, color: "var(--baseline)" }]
      : []),
  ];

  return (
    <div>
      {positiveTotal > 0 && segments.length > 0 && (
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--gridline)]">
          {segments.map((s, i) => (
            <div
              key={s.id}
              style={{
                width: `${Math.max((s.amount / positiveTotal) * 100, 0.5)}%`,
                background: s.color,
              }}
              className={i > 0 ? "ml-0.5" : undefined}
              title={`${s.name}: ${formatMoney(s.amount, true)}`}
            />
          ))}
        </div>
      )}

      <ul className="mt-4 divide-y divide-[var(--border)]">
        {items.map((item, i) => (
          <li key={item.id} className="flex items-center justify-between gap-3 py-2">
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ background: colorOf(i) }}
              />
              <div>
                <p className="text-sm text-[var(--ink-primary)]">{item.name}</p>
                {item.note && <p className="text-xs text-[var(--ink-muted)]">{item.note}</p>}
              </div>
            </div>
            <p className="text-sm text-[var(--ink-secondary)]">{formatMoney(item.amount, true)}</p>
          </li>
        ))}
        <li className="flex items-center justify-between gap-3 py-2">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ background: remainderAmount < 0 ? "var(--status-critical)" : "var(--baseline)" }}
            />
            <p className="text-sm font-medium text-[var(--ink-primary)]">
              {remainderAmount < 0 ? "Short of what's already earmarked" : remainderLabel}
            </p>
          </div>
          <p
            className={`text-sm font-medium ${
              remainderAmount < 0 ? "text-[var(--status-critical)]" : "text-[var(--ink-primary)]"
            }`}
          >
            {formatMoney(remainderAmount, true)}
          </p>
        </li>
      </ul>
    </div>
  );
}

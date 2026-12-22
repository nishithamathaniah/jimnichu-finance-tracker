import { confirmRecurringDueAction } from "@/app/actions/recurring";
import { formatMoney } from "@/lib/format";

export type DueBill = {
  id: string;
  name: string;
  amount: number;
  nextDueDate: Date;
  sourceAccountNickname: string;
};

// Never auto-posted — this is the "confirm the real transfer already
// happened" step for every bill. Amount and date default to what's
// expected but are editable in case either differed.
export function DueBills({ bills }: { bills: DueBill[] }) {
  if (bills.length === 0) return null;

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-[var(--status-warning)] bg-[var(--status-warning)]/10 px-4 py-3">
      <p className="text-sm font-medium text-[var(--ink-primary)]">
        {bills.length} bill{bills.length > 1 ? "s" : ""} due — confirm once you&apos;ve actually
        paid
      </p>
      <div className="flex flex-col gap-2">
        {bills.map((bill) => (
          <form
            key={bill.id}
            action={confirmRecurringDueAction}
            className="flex flex-wrap items-center gap-2 rounded-lg bg-[var(--surface)] p-2"
          >
            <input type="hidden" name="id" value={bill.id} />
            <div className="mr-auto min-w-0">
              <p className="truncate text-sm text-[var(--ink-primary)]">{bill.name}</p>
              <p className="text-xs text-[var(--ink-muted)]">{bill.sourceAccountNickname}</p>
            </div>
            <input
              type="number"
              name="amount"
              step="0.01"
              min="0"
              defaultValue={bill.amount}
              className="w-24 rounded-lg border border-[var(--border)] bg-transparent px-2 py-1 text-xs text-[var(--ink-primary)]"
            />
            <input
              type="date"
              name="date"
              defaultValue={new Date().toISOString().slice(0, 10)}
              className="rounded-lg border border-[var(--border)] bg-transparent px-2 py-1 text-xs text-[var(--ink-primary)]"
            />
            <button
              type="submit"
              className="rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] px-3 py-1 text-xs font-medium hover:opacity-90"
            >
              Mark as paid
            </button>
          </form>
        ))}
      </div>
      <p className="text-xs text-[var(--ink-muted)]">
        {formatMoney(bills.reduce((s, b) => s + b.amount, 0), true)} total if all confirmed as
        shown.
      </p>
    </div>
  );
}

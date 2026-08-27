"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { syncRecurringAction } from "@/app/actions/sync";
import { formatMoney } from "@/lib/format";
import type { PostedItem } from "@/lib/recurring";

// Fires once when the dashboard mounts: catches up on bill-reserve
// accruals since the last visit — pure bookkeeping (reshuffling how
// much of your existing balance is earmarked), never a posted
// transaction, since only a person confirming a real bank transfer can
// do that (see DueBills). Runs as a Server Action (not during page
// render) so link-prefetching can never trigger it.
export function SyncOnLoad() {
  const router = useRouter();
  const [posted, setPosted] = useState<PostedItem[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    syncRecurringAction().then((result) => {
      if (cancelled) return;
      if (result.length > 0) {
        setPosted(result);
        router.refresh();
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!posted || posted.length === 0) return null;

  return (
    <div className="mx-auto mt-4 max-w-6xl px-4">
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--ink-secondary)]">
        <p className="font-medium text-[var(--ink-primary)]">
          Set aside {posted.length} bill reserve{posted.length > 1 ? "s" : ""} for this period —
          no money moved, just earmarked:
        </p>
        <ul className="mt-1 list-inside list-disc space-y-0.5">
          {posted.map((item, i) => (
            <li key={i}>
              {item.ruleName} — {formatMoney(item.amount, true)}
            </li>
          ))}
        </ul>
        <button
          onClick={() => setPosted(null)}
          className="mt-2 text-xs text-[var(--ink-muted)] underline"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}

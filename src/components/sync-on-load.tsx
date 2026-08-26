"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { syncRecurringAction } from "@/app/actions/sync";
import { formatMoney } from "@/lib/format";
import type { PostedItem } from "@/lib/recurring";

// Fires once when the dashboard mounts: catches up on any recurring
// bills, salary sweeps, or bill-reserve accruals that came due since the
// last visit — the "recording without manual intervention" the whole
// app is built around. Runs as a Server Action (not during page render)
// so link-prefetching can never trigger it.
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
          Caught up {posted.length} recurring item{posted.length > 1 ? "s" : ""} since your last
          visit:
        </p>
        <ul className="mt-1 list-inside list-disc space-y-0.5">
          {posted.map((item, i) => (
            <li key={i}>
              {item.ruleName} — {item.kind === "accrual" ? "set aside" : "posted"}{" "}
              {formatMoney(item.amount, true)}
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

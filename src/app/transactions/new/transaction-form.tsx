"use client";

import { useState } from "react";
import { createTransactionAction } from "@/app/actions/transactions";
import { CATEGORY_KINDS, type CategoryKind } from "@/lib/constants";
import { formatMoney } from "@/lib/format";

type Account = { id: string; nickname: string; owner: { name: string } };
type Category = { id: string; name: string; kind: string };

export function TransactionForm({
  accounts,
  categories,
  defaultAccountId,
  availableToSpend,
}: {
  accounts: Account[];
  categories: Category[];
  defaultAccountId?: string;
  // Balance minus whatever's already earmarked to an envelope, per account —
  // used to warn (not block) when a spend would dip into a bill reserve or goal.
  availableToSpend: Record<string, number>;
}) {
  const [direction, setDirection] = useState<"OUT" | "IN">("OUT");
  const [accountId, setAccountId] = useState(defaultAccountId ?? "");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [showMore, setShowMore] = useState(false);

  const relevantCategories = categories.filter((c) =>
    direction === "IN" ? c.kind === "INCOME" : c.kind === "EXPENSE" || c.kind === "GIVING" || c.kind === "CUSTODIAL",
  );

  const parsedAmount = Number(amount);
  const available = accountId ? availableToSpend[accountId] : undefined;
  const wouldDipIntoReserve =
    direction === "OUT" &&
    available !== undefined &&
    Number.isFinite(parsedAmount) &&
    parsedAmount > 0 &&
    parsedAmount > available;

  return (
    <form action={createTransactionAction} className="mt-6 flex flex-col gap-5">
      <div className="flex gap-2">
        {(["OUT", "IN"] as const).map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => {
              setDirection(d);
              setCategoryId("");
            }}
            className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition ${
              direction === d
                ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--page)]"
                : "border-[var(--border)] text-[var(--ink-secondary)]"
            }`}
          >
            {d === "OUT" ? "Money out" : "Money in"}
          </button>
        ))}
        <input type="hidden" name="direction" value={direction} />
      </div>

      <label className="flex flex-col gap-1 text-sm text-[var(--ink-secondary)]">
        Amount (₹)
        <input
          type="number"
          name="amount"
          step="0.01"
          min="0"
          required
          autoFocus
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-2xl font-medium tabular-nums text-[var(--ink-primary)]"
          placeholder="0"
        />
      </label>

      {wouldDipIntoReserve && (
        <p className="rounded-lg border border-[var(--status-warning)] bg-[var(--status-warning)]/10 px-3 py-2 text-xs text-[var(--status-warning)]">
          This is more than the {formatMoney(available as number)} available to spend in this
          account — the rest would come out of money already earmarked for a bill reserve or
          goal. Still fine to save if that&apos;s intentional.
        </p>
      )}

      <div>
        <p className="text-sm text-[var(--ink-secondary)]">Category</p>
        <input type="hidden" name="categoryId" value={categoryId} required />
        <div className="mt-1.5 flex flex-wrap gap-2">
          {relevantCategories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategoryId(c.id)}
              className={`rounded-full border px-3 py-1.5 text-sm transition ${
                categoryId === c.id
                  ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--page)]"
                  : "border-[var(--border)] text-[var(--ink-secondary)] hover:border-[var(--ink-primary)]"
              }`}
            >
              {c.name}
              {c.kind === "CUSTODIAL" ? ` (${CATEGORY_KINDS[c.kind as CategoryKind]})` : ""}
            </button>
          ))}
        </div>
      </div>

      <label className="flex flex-col gap-1 text-sm text-[var(--ink-secondary)]">
        Account
        <select
          name="accountId"
          required
          value={accountId}
          onChange={(e) => setAccountId(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-[var(--ink-primary)]"
        >
          <option value="" disabled>
            Choose an account
          </option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.owner.name} — {a.nickname}
            </option>
          ))}
        </select>
        {direction === "OUT" && available !== undefined && (
          <span className="text-xs text-[var(--ink-muted)]">
            {formatMoney(available)} available to spend in this account right now
          </span>
        )}
      </label>

      {showMore ? (
        <>
          <label className="flex flex-col gap-1 text-sm text-[var(--ink-secondary)]">
            Date
            <input
              type="date"
              name="date"
              required
              defaultValue={new Date().toISOString().slice(0, 10)}
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-[var(--ink-primary)]"
            />
          </label>

          <label className="flex flex-col gap-1 text-sm text-[var(--ink-secondary)]">
            Description (optional)
            <input
              type="text"
              name="description"
              className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-[var(--ink-primary)]"
            />
          </label>

          <label className="flex items-center gap-2 text-sm text-[var(--ink-secondary)]">
            <input type="checkbox" name="isCustodial" />
            This isn&apos;t our money (e.g. passthrough) — exclude from spend charts
          </label>
        </>
      ) : (
        <>
          {/* Still submitted even when collapsed, defaulting to today. */}
          <input type="hidden" name="date" value={new Date().toISOString().slice(0, 10)} />
          <button
            type="button"
            onClick={() => setShowMore(true)}
            className="self-start text-xs text-[var(--ink-primary)] underline"
          >
            Different date, a note, or passthrough money?
          </button>
        </>
      )}

      <button
        type="submit"
        className="mt-2 rounded-lg bg-[var(--ink-primary)] text-[var(--page)] px-4 py-2 font-medium hover:opacity-90"
      >
        Save transaction
      </button>
    </form>
  );
}

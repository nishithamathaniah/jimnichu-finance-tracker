"use client";

import { useState } from "react";
import { createRecurringRuleAction } from "@/app/actions/recurring";

type Account = { id: string; nickname: string; owner: { name: string } };
type Category = { id: string; name: string; kind: string };
type Envelope = { id: string; name: string; accountId: string };

export function NewRecurringRuleForm({
  accounts,
  categories,
  envelopes,
}: {
  accounts: Account[];
  categories: Category[];
  envelopes: Envelope[];
}) {
  const [direction, setDirection] = useState<"IN" | "OUT" | "TRANSFER">("OUT");
  const [sourceAccountId, setSourceAccountId] = useState("");

  const sourceEnvelopes = envelopes.filter((e) => e.accountId === sourceAccountId);

  return (
    <form action={createRecurringRuleAction} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
      <label className="flex flex-col gap-1 text-xs text-[var(--ink-secondary)]">
        Name
        <input
          type="text"
          name="name"
          required
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm text-[var(--ink-primary)]"
        />
      </label>

      <label className="flex flex-col gap-1 text-xs text-[var(--ink-secondary)]">
        Type
        <select
          name="direction"
          value={direction}
          onChange={(e) => setDirection(e.target.value as typeof direction)}
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm text-[var(--ink-primary)]"
        >
          <option value="OUT">Bill / expense</option>
          <option value="IN">Income</option>
          <option value="TRANSFER">Transfer between accounts</option>
        </select>
      </label>

      <label className="flex flex-col gap-1 text-xs text-[var(--ink-secondary)]">
        Amount (₹, full amount due each cycle)
        <input
          type="number"
          name="amount"
          step="0.01"
          min="0"
          required
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm text-[var(--ink-primary)]"
        />
      </label>

      <label className="flex flex-col gap-1 text-xs text-[var(--ink-secondary)]">
        Every how many months
        <input
          type="number"
          name="frequencyMonths"
          min="1"
          max="12"
          defaultValue={1}
          required
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm text-[var(--ink-primary)]"
        />
      </label>

      <label className="flex flex-col gap-1 text-xs text-[var(--ink-secondary)]">
        Next due date
        <input
          type="date"
          name="nextDueDate"
          required
          defaultValue={new Date().toISOString().slice(0, 10)}
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm text-[var(--ink-primary)]"
        />
      </label>

      <label className="flex flex-col gap-1 text-xs text-[var(--ink-secondary)]">
        {direction === "TRANSFER" ? "From account" : "Account"}
        <select
          name="sourceAccountId"
          required
          value={sourceAccountId}
          onChange={(e) => setSourceAccountId(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm text-[var(--ink-primary)]"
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
      </label>

      {direction === "TRANSFER" && (
        <label className="flex flex-col gap-1 text-xs text-[var(--ink-secondary)]">
          To account
          <select
            name="destinationAccountId"
            required
            className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm text-[var(--ink-primary)]"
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
        </label>
      )}

      {direction !== "TRANSFER" && (
        <label className="flex flex-col gap-1 text-xs text-[var(--ink-secondary)]">
          Category
          <select
            name="categoryId"
            className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm text-[var(--ink-primary)]"
          >
            <option value="">None</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {sourceEnvelopes.length > 0 && (
        <label className="flex flex-col gap-1 text-xs text-[var(--ink-secondary)]">
          Bill-reserve envelope (accrues monthly, drains on the due date)
          <select
            name="envelopeId"
            className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm text-[var(--ink-primary)]"
          >
            <option value="">None</option>
            {sourceEnvelopes.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </label>
      )}

      <label className="flex items-center gap-2 text-xs text-[var(--ink-secondary)] sm:col-span-2">
        <input type="checkbox" name="isCustodial" />
        This isn&apos;t our money (e.g. passthrough) — exclude from spend charts
      </label>

      <button
        type="submit"
        className="mt-2 rounded-lg bg-[var(--series-1)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 sm:col-span-2"
      >
        Add rule
      </button>
    </form>
  );
}

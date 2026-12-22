"use client";

import { useState } from "react";
import { recordOtherIncomeAction } from "@/app/actions/income";

export function OtherIncomeForm() {
  const [amount, setAmount] = useState("");

  return (
    <form action={recordOtherIncomeAction} className="mt-6 flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm text-[var(--ink-secondary)]">
        Amount received (₹)
        <input
          type="number"
          name="amount"
          step="0.01"
          min="0"
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-[var(--ink-primary)]"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm text-[var(--ink-secondary)]">
        Date it landed
        <input
          type="date"
          name="date"
          required
          defaultValue={new Date().toISOString().slice(0, 10)}
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-[var(--ink-primary)]"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm text-[var(--ink-secondary)]">
        Note (optional)
        <input
          type="text"
          name="note"
          placeholder="e.g. School work, Birthday gift"
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-[var(--ink-primary)]"
        />
      </label>

      <button
        type="submit"
        className="mt-2 rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] px-4 py-2 font-medium hover:opacity-90"
      >
        Save
      </button>
    </form>
  );
}

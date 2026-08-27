"use client";

import { useState } from "react";
import { recordNichuSalaryAction } from "@/app/actions/income";
import { formatMoney } from "@/lib/format";

export function NichuSalaryForm() {
  const [amount, setAmount] = useState("20000");
  const [householdShare, setHouseholdShare] = useState("10000");
  const [jointSavingsShare, setJointSavingsShare] = useState("10000");

  const amountNum = Number(amount) || 0;
  const householdNum = Number(householdShare) || 0;
  const savingsNum = Number(jointSavingsShare) || 0;
  const leftover = amountNum - householdNum - savingsNum;

  return (
    <form action={recordNichuSalaryAction} className="mt-6 flex flex-col gap-4">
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
        → Household Ops (ICICI)
        <input
          type="number"
          name="householdShare"
          step="0.01"
          min="0"
          required
          value={householdShare}
          onChange={(e) => setHouseholdShare(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-[var(--ink-primary)]"
        />
      </label>

      <label className="flex flex-col gap-1 text-sm text-[var(--ink-secondary)]">
        → Joint Savings &amp; Goals (SBI)
        <input
          type="number"
          name="jointSavingsShare"
          step="0.01"
          min="0"
          required
          value={jointSavingsShare}
          onChange={(e) => setJointSavingsShare(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-[var(--ink-primary)]"
        />
      </label>

      <p
        className={`text-xs ${
          leftover < -0.01 ? "text-[var(--status-critical)]" : "text-[var(--ink-muted)]"
        }`}
      >
        {leftover < -0.01
          ? `The two shares add up to ${formatMoney(-leftover, true)} more than the amount received.`
          : leftover > 0.01
            ? `${formatMoney(leftover, true)} will stay in your HDFC (not swept anywhere).`
            : "The full amount is accounted for."}
      </p>

      <button
        type="submit"
        disabled={leftover < -0.01}
        className="mt-2 rounded-lg bg-[var(--series-1)] px-4 py-2 font-medium text-white hover:opacity-90 disabled:opacity-50"
      >
        Save
      </button>
    </form>
  );
}

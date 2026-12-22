"use client";

import { useState } from "react";
import { createTransferAction } from "@/app/actions/transfers";

type Account = { id: string; nickname: string; owner: { name: string } };
type Envelope = { id: string; name: string; accountId: string; account: { nickname: string } };

export function TransferForm({ accounts, envelopes }: { accounts: Account[]; envelopes: Envelope[] }) {
  const [destinationAccountId, setDestinationAccountId] = useState("");

  const destinationEnvelopes = envelopes.filter((e) => e.accountId === destinationAccountId);

  return (
    <form action={createTransferAction} className="mt-6 flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm text-[var(--ink-secondary)]">
        From
        <select
          name="sourceAccountId"
          required
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-[var(--ink-primary)]"
        >
          <option value="" disabled>
            Source account
          </option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.owner.name} — {a.nickname}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm text-[var(--ink-secondary)]">
        To
        <select
          name="destinationAccountId"
          required
          value={destinationAccountId}
          onChange={(e) => setDestinationAccountId(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-[var(--ink-primary)]"
        >
          <option value="" disabled>
            Destination account
          </option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.owner.name} — {a.nickname}
            </option>
          ))}
        </select>
      </label>

      {destinationEnvelopes.length > 0 && (
        <label className="flex flex-col gap-1 text-sm text-[var(--ink-secondary)]">
          Earmark to a goal in the destination account (optional)
          <select
            name="envelopeId"
            className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-[var(--ink-primary)]"
          >
            <option value="">No — leave unallocated</option>
            {destinationEnvelopes.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </label>
      )}

      <label className="flex flex-col gap-1 text-sm text-[var(--ink-secondary)]">
        Amount (₹)
        <input
          type="number"
          name="amount"
          step="0.01"
          min="0"
          required
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-[var(--ink-primary)]"
        />
      </label>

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
        Note (optional)
        <input
          type="text"
          name="description"
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-[var(--ink-primary)]"
        />
      </label>

      <button
        type="submit"
        className="mt-2 rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] px-4 py-2 font-medium hover:opacity-90"
      >
        Save transfer
      </button>
    </form>
  );
}

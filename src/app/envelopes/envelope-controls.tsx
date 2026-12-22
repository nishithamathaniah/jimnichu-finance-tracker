"use client";

import { useState } from "react";
import { adjustEnvelopeAction, setEnvelopeTargetAction } from "@/app/actions/envelopes";

export function EnvelopeControls({
  envelopeId,
  targetAmount,
}: {
  envelopeId: string;
  targetAmount: number | null;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-3">
      <button
        onClick={() => setOpen((v) => !v)}
        className="text-xs text-[var(--ink-primary)] underline"
      >
        {open ? "Hide" : "Allocate / adjust"}
      </button>
      {open && (
        <div className="mt-2 flex flex-col gap-2">
          <form action={adjustEnvelopeAction} className="flex items-center gap-2">
            <input type="hidden" name="envelopeId" value={envelopeId} />
            <input
              type="number"
              name="amount"
              step="0.01"
              placeholder="Amount (- to withdraw)"
              required
              className="w-40 rounded-lg border border-[var(--border)] bg-transparent px-2 py-1 text-xs text-[var(--ink-primary)]"
            />
            <input
              type="text"
              name="note"
              placeholder="Note"
              className="flex-1 rounded-lg border border-[var(--border)] bg-transparent px-2 py-1 text-xs text-[var(--ink-primary)]"
            />
            <button
              type="submit"
              className="rounded-lg border border-[var(--border)] px-2 py-1 text-xs text-[var(--ink-primary)] hover:bg-[var(--border)]"
            >
              Apply
            </button>
          </form>
          <form action={setEnvelopeTargetAction} className="flex items-center gap-2">
            <input type="hidden" name="envelopeId" value={envelopeId} />
            <input
              type="number"
              name="targetAmount"
              step="0.01"
              defaultValue={targetAmount ?? ""}
              placeholder="Target amount"
              className="w-40 rounded-lg border border-[var(--border)] bg-transparent px-2 py-1 text-xs text-[var(--ink-primary)]"
            />
            <button
              type="submit"
              className="rounded-lg border border-[var(--border)] px-2 py-1 text-xs text-[var(--ink-primary)] hover:bg-[var(--border)]"
            >
              Set target
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

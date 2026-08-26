"use client";

import { useActionState } from "react";
import { setOpeningBalanceAction } from "@/app/actions/accounts";

async function action(_prev: void, formData: FormData) {
  await setOpeningBalanceAction(formData);
}

export function OpeningBalanceForm({
  accountId,
  openingBalance,
  openingDate,
}: {
  accountId: string;
  openingBalance: number;
  openingDate: string;
}) {
  const [, formAction, pending] = useActionState(action, undefined);

  return (
    <form action={formAction} className="mt-3 flex flex-wrap items-end gap-3">
      <input type="hidden" name="accountId" value={accountId} />
      <label className="flex flex-col gap-1 text-xs text-[var(--ink-secondary)]">
        Balance (₹)
        <input
          type="number"
          step="0.01"
          name="openingBalance"
          defaultValue={openingBalance}
          className="w-36 rounded-lg border border-[var(--border)] bg-transparent px-3 py-1.5 text-sm text-[var(--ink-primary)]"
        />
      </label>
      <label className="flex flex-col gap-1 text-xs text-[var(--ink-secondary)]">
        As of
        <input
          type="date"
          name="openingDate"
          defaultValue={openingDate}
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-1.5 text-sm text-[var(--ink-primary)]"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--ink-primary)] hover:bg-[var(--border)] disabled:opacity-60"
      >
        {pending ? "Saving…" : "Save"}
      </button>
    </form>
  );
}

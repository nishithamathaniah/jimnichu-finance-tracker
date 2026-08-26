import { prisma } from "@/lib/prisma";
import { TransferForm } from "./transfer-form";

export default async function NewTransferPage() {
  const [accounts, envelopes] = await Promise.all([
    prisma.account.findMany({ include: { owner: true }, orderBy: [{ ownerId: "asc" }, { sortOrder: "asc" }] }),
    prisma.envelope.findMany({ include: { account: true }, orderBy: { sortOrder: "asc" } }),
  ]);

  return (
    <main className="mx-auto max-w-lg px-4 py-8">
      <h1 className="text-lg font-semibold text-[var(--ink-primary)]">Move money between accounts</h1>
      <p className="mt-1 text-sm text-[var(--ink-secondary)]">
        Reduces the source account and increases the destination account — nothing else moves.
      </p>
      <TransferForm accounts={accounts} envelopes={envelopes} />
    </main>
  );
}

import { prisma } from "@/lib/prisma";
import { getUnallocatedByAccount } from "@/lib/balances";
import { TransactionForm } from "./transaction-form";

export default async function NewTransactionPage({
  searchParams,
}: {
  searchParams: Promise<{ accountId?: string }>;
}) {
  const { accountId } = await searchParams;

  const [accounts, categories, availableToSpend, spendingAccount] = await Promise.all([
    prisma.account.findMany({ include: { owner: true }, orderBy: [{ ownerId: "asc" }, { sortOrder: "asc" }] }),
    prisma.category.findMany({
      where: { kind: { in: ["EXPENSE", "GIVING", "INCOME", "CUSTODIAL"] } },
      orderBy: { sortOrder: "asc" },
    }),
    getUnallocatedByAccount(),
    // Nearly every transaction happens here, so it's the default unless
    // a specific account was asked for (e.g. from that account's own page).
    prisma.account.findFirst({ where: { purpose: "SPENDING" } }),
  ]);

  return (
    <main className="mx-auto max-w-lg px-4 py-8">
      <h1 className="font-display text-xl font-medium text-[var(--ink-primary)]">Add a transaction</h1>
      <p className="mt-1 text-sm text-[var(--ink-secondary)]">
        This only changes the balance of the account you pick — no other account is touched.
      </p>
      <TransactionForm
        accounts={accounts}
        categories={categories}
        defaultAccountId={accountId ?? spendingAccount?.id}
        availableToSpend={availableToSpend}
      />
    </main>
  );
}

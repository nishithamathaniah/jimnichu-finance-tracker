import { prisma } from "@/lib/prisma";

// An account's balance is never stored — it's always derived from its own
// transactions, so recording an expense against one account can never
// touch another account's balance. A transaction dated before the
// account's openingDate is excluded: the opening balance is a trusted
// snapshot "as of" that date, so anything before it is already baked
// into that number and would otherwise be double-counted.
export async function getAccountBalances(): Promise<Record<string, number>> {
  const accounts = await prisma.account.findMany({
    select: { id: true, openingBalance: true, openingDate: true },
  });
  const transactions = await prisma.transaction.findMany({
    select: { accountId: true, direction: true, amount: true, date: true },
  });

  const openingDateByAccount = new Map(accounts.map((a) => [a.id, a.openingDate]));
  const balances: Record<string, number> = {};
  for (const account of accounts) {
    balances[account.id] = account.openingBalance;
  }
  for (const t of transactions) {
    const openingDate = openingDateByAccount.get(t.accountId);
    if (!openingDate || t.date < openingDate) continue;
    const sign = t.direction === "OUT" ? -1 : 1;
    balances[t.accountId] = (balances[t.accountId] ?? 0) + sign * t.amount;
  }
  return balances;
}

export async function getAccountBalance(accountId: string): Promise<number> {
  const account = await prisma.account.findUniqueOrThrow({
    where: { id: accountId },
    select: { openingBalance: true, openingDate: true },
  });
  const sums = await prisma.transaction.groupBy({
    by: ["direction"],
    where: { accountId, date: { gte: account.openingDate } },
    _sum: { amount: true },
  });
  let balance = account.openingBalance;
  for (const row of sums) {
    const delta = row._sum.amount ?? 0;
    balance += row.direction === "OUT" ? -delta : delta;
  }
  return balance;
}

// Cash sitting in an account that hasn't been earmarked to any of its
// envelopes yet — the number that tells Jim & Nichu "you have this much
// to allocate" in the Reserve / Big Goals accounts.
export async function getUnallocatedByAccount(): Promise<Record<string, number>> {
  const balances = await getAccountBalances();
  const envelopeSums = await prisma.envelope.groupBy({
    by: ["accountId"],
    _sum: { currentAmount: true },
  });
  const unallocated: Record<string, number> = { ...balances };
  for (const row of envelopeSums) {
    unallocated[row.accountId] =
      (unallocated[row.accountId] ?? 0) - (row._sum.currentAmount ?? 0);
  }
  return unallocated;
}

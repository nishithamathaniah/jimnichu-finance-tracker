import { prisma } from "@/lib/prisma";
import { getAccountBalances, getUnallocatedByAccount } from "@/lib/balances";
import { monthKey } from "@/lib/format";
import type { ReportGroup } from "@/lib/constants";

export async function getDashboardData() {
  const [accounts, envelopes, balances, unallocated, upcoming, recent] = await Promise.all([
    prisma.account.findMany({
      include: { owner: true },
      orderBy: [{ ownerId: "asc" }, { sortOrder: "asc" }],
    }),
    // PERIODIC_BILL envelopes (rent, giving, EB, maintenance, wifi) are
    // shown on their account's own page as part of its money breakdown —
    // this list is long-term goals & reserves only.
    prisma.envelope.findMany({
      where: { kind: { not: "PERIODIC_BILL" } },
      include: { account: true },
      orderBy: [{ sortOrder: "asc" }],
    }),
    getAccountBalances(),
    getUnallocatedByAccount(),
    prisma.recurringRule.findMany({
      where: { isActive: true },
      include: { category: true, sourceAccount: true, destinationAccount: true },
      orderBy: { nextDueDate: "asc" },
      take: 8,
    }),
    prisma.transaction.findMany({
      include: { account: true, category: true },
      orderBy: { date: "desc" },
      take: 10,
    }),
  ]);

  const netWorth = Object.values(balances).reduce((a, b) => a + b, 0);

  return { accounts, envelopes, balances, unallocated, upcoming, recent, netWorth };
}

export async function getMonthSummary(monthsBack = 0) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - monthsBack, 1);
  const end = new Date(now.getFullYear(), now.getMonth() - monthsBack + 1, 1);

  const rows = await prisma.transaction.groupBy({
    by: ["direction"],
    where: {
      isCustodial: false,
      date: { gte: start, lt: end },
      category: { kind: { in: ["INCOME", "EXPENSE", "GIVING"] } },
    },
    _sum: { amount: true },
  });

  let income = 0;
  let expense = 0;
  for (const row of rows) {
    if (row.direction === "IN") income += row._sum.amount ?? 0;
    else expense += row._sum.amount ?? 0;
  }
  return { income, expense };
}

export async function getCategorySpend(monthsBack = 0) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - monthsBack, 1);
  const end = new Date(now.getFullYear(), now.getMonth() - monthsBack + 1, 1);

  const rows = await prisma.transaction.findMany({
    where: {
      direction: "OUT",
      isCustodial: false,
      date: { gte: start, lt: end },
      category: { kind: { in: ["EXPENSE", "GIVING"] } },
    },
    include: { category: true },
  });

  const byGroup = new Map<ReportGroup, number>();
  const byCategory = new Map<string, number>();
  for (const row of rows) {
    if (!row.category) continue;
    const group = row.category.reportGroup as ReportGroup;
    byGroup.set(group, (byGroup.get(group) ?? 0) + row.amount);
    byCategory.set(row.category.name, (byCategory.get(row.category.name) ?? 0) + row.amount);
  }

  return {
    start,
    end,
    byGroup: [...byGroup.entries()].map(([group, amount]) => ({ group, amount })),
    byCategory: [...byCategory.entries()]
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount),
  };
}

export async function getMonthlyTrend(months = 6) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);

  const rows = await prisma.transaction.findMany({
    where: {
      date: { gte: start },
      isCustodial: false,
      category: { kind: { in: ["INCOME", "EXPENSE", "GIVING"] } },
    },
    select: { date: true, amount: true, direction: true },
  });

  const buckets = new Map<string, { income: number; expense: number }>();
  for (let i = 0; i < months; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - (months - 1 - i), 1);
    buckets.set(monthKey(d), { income: 0, expense: 0 });
  }
  for (const row of rows) {
    const key = monthKey(row.date);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    if (row.direction === "IN") bucket.income += row.amount;
    else bucket.expense += row.amount;
  }

  return [...buckets.entries()].map(([month, v]) => ({ month, ...v }));
}

export async function getBudgetVsActual(months = 6) {
  const now = new Date();
  const rules = await prisma.recurringRule.findMany({
    where: { isActive: true, direction: "OUT" },
  });
  // A weekly rule's accrualAmount is per week — scale it to a monthly
  // figure (52 weeks / 12 months) so it's comparable to the monthly bills.
  const monthly = rules.reduce(
    (sum, r) => sum + (r.frequencyUnit === "WEEK" ? r.accrualAmount * (52 / 12) : r.accrualAmount),
    0,
  );

  const start = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);
  const actualRows = await prisma.transaction.findMany({
    where: {
      direction: "OUT",
      isCustodial: false,
      date: { gte: start },
      category: { kind: { in: ["EXPENSE", "GIVING"] } },
    },
    select: { date: true, amount: true },
  });

  const buckets = new Map<string, number>();
  for (let i = 0; i < months; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - (months - 1 - i), 1);
    buckets.set(monthKey(d), 0);
  }
  for (const row of actualRows) {
    const key = monthKey(row.date);
    if (!buckets.has(key)) continue;
    buckets.set(key, (buckets.get(key) ?? 0) + row.amount);
  }

  return [...buckets.entries()].map(([month, actual]) => ({
    month,
    budget: monthly,
    actual,
  }));
}

// Jim's salary has no fixed date, so instead of a recurring rule the
// dashboard just checks whether it's already been recorded this month —
// if not, a nudge shows up (see the dashboard page).
export async function hasRecordedJimSalaryThisMonth(): Promise<boolean> {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const count = await prisma.transaction.count({
    where: {
      date: { gte: start },
      category: { name: "Salary – Jim" },
    },
  });
  return count > 0;
}

export async function getOpenLoans() {
  const loans = await prisma.loan.findMany({
    where: { outstanding: { gt: 1 } },
    include: { lenderAccount: true, borrowerAccount: true },
    orderBy: { createdAt: "asc" },
  });
  return loans;
}

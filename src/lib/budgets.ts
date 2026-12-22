import { prisma } from "@/lib/prisma";

export type CategoryBudgetStatus = {
  categoryId: string;
  name: string;
  reportGroup: string;
  monthlyBudget: number;
  spent: number;
  remaining: number;
};

// "Remaining" for a budgeted category is never a stored balance — it's
// always monthlyBudget minus this calendar month's spend on that
// category, computed fresh on every read. Unlike an Envelope (which
// accrues and carries a balance forward for bills not yet due), a
// monthly budget always resets at the start of the month: last month's
// overspend or underspend has no effect on what's "left" this month.
export async function getMonthlyBudgetStatus(now: Date = new Date()): Promise<CategoryBudgetStatus[]> {
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  const categories = await prisma.category.findMany({
    where: { monthlyBudget: { not: null } },
    orderBy: { sortOrder: "asc" },
  });
  if (categories.length === 0) return [];

  const spendRows = await prisma.transaction.groupBy({
    by: ["categoryId"],
    where: {
      categoryId: { in: categories.map((c) => c.id) },
      direction: "OUT",
      isCustodial: false,
      date: { gte: start, lt: end },
    },
    _sum: { amount: true },
  });
  const spentByCategory = new Map(spendRows.map((r) => [r.categoryId, r._sum.amount ?? 0]));

  return categories.map((c) => {
    const spent = spentByCategory.get(c.id) ?? 0;
    const monthlyBudget = c.monthlyBudget ?? 0;
    return {
      categoryId: c.id,
      name: c.name,
      reportGroup: c.reportGroup,
      monthlyBudget,
      spent,
      remaining: monthlyBudget - spent,
    };
  });
}

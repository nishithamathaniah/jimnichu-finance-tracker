import { getCategorySpend, getMonthlyTrend, getBudgetVsActual } from "@/lib/queries";
import { formatMoney } from "@/lib/format";
import { CategoryBreakdownChart } from "@/components/charts/category-breakdown-chart";
import { MonthlyTrendChart } from "@/components/charts/monthly-trend-chart";
import { BudgetVsActualChart } from "@/components/charts/budget-vs-actual-chart";

export default async function ReportsPage() {
  const [spend, trend, budget] = await Promise.all([
    getCategorySpend(0),
    getMonthlyTrend(6),
    getBudgetVsActual(6),
  ]);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-lg font-semibold text-[var(--ink-primary)]">Reports</h1>

      <section className="mt-6">
        <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
          Income vs expense — last 6 months
        </h2>
        <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <MonthlyTrendChart data={trend} />
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
          Periodic bills — budgeted vs actual
        </h2>
        <p className="mt-1 text-xs text-[var(--ink-secondary)]">
          &quot;Budgeted&quot; is the steady monthly set-aside for every active bill (rent, giving,
          electricity, maintenance, wifi); &quot;actual&quot; is what really posted that month —
          bi-monthly/quarterly bills show as spikes here even though their reserve grows
          smoothly behind the scenes.
        </p>
        <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <BudgetVsActualChart data={budget} />
        </div>
      </section>

      <section className="mt-8 pb-12">
        <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
          This month by category
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <CategoryBreakdownChart data={spend.byGroup} />
          </div>
          <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-left text-xs uppercase tracking-wide text-[var(--ink-muted)]">
                  <th className="px-4 py-2 font-medium">Category</th>
                  <th className="px-4 py-2 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {spend.byCategory.length === 0 && (
                  <tr>
                    <td colSpan={2} className="px-4 py-6 text-center text-[var(--ink-muted)]">
                      Nothing recorded this month yet.
                    </td>
                  </tr>
                )}
                {spend.byCategory.map((c) => (
                  <tr key={c.name}>
                    <td className="px-4 py-2 text-[var(--ink-secondary)]">{c.name}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-[var(--ink-primary)]">
                      {formatMoney(c.amount, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </main>
  );
}

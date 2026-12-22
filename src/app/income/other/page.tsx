import { OtherIncomeForm } from "./other-income-form";

export default function OtherIncomePage() {
  return (
    <main className="mx-auto max-w-lg px-4 py-8">
      <h1 className="text-lg font-semibold text-[var(--ink-primary)]">Record other income</h1>
      <p className="mt-1 text-sm text-[var(--ink-secondary)]">
        For anything irregular — the school work with your dad, a cash or bank gift — whenever
        it actually happens. Lands straight in Spending (ICICI), same as your salary.
      </p>
      <OtherIncomeForm />
    </main>
  );
}

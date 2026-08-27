import { JimSalaryForm } from "./jim-salary-form";

export default function JimSalaryPage() {
  return (
    <main className="mx-auto max-w-lg px-4 py-8">
      <h1 className="text-lg font-semibold text-[var(--ink-primary)]">Record Jim&apos;s salary</h1>
      <p className="mt-1 text-sm text-[var(--ink-secondary)]">
        Use this the day it actually lands — no need to guess a date in advance. This records
        the salary in IndusInd and sweeps the two shares out, same as before.
      </p>
      <JimSalaryForm />
    </main>
  );
}

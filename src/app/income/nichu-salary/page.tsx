import { NichuSalaryForm } from "./nichu-salary-form";

export default function NichuSalaryPage() {
  return (
    <main className="mx-auto max-w-lg px-4 py-8">
      <h1 className="text-lg font-semibold text-[var(--ink-primary)]">Record your salary</h1>
      <p className="mt-1 text-sm text-[var(--ink-secondary)]">
        Use this once the transfer is actually done — the app never assumes a bank transfer
        happened just because a date arrived.
      </p>
      <NichuSalaryForm />
    </main>
  );
}

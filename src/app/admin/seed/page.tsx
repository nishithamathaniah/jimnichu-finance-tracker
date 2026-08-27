import { SeedForm } from "./seed-form";

// A plain page instead of a curl command / browser console, for triggering
// the one-time production seed from a device that has neither (e.g. an
// iPad). No session check here — there's no user to log in as before the
// database is seeded — the actual protection is that /api/admin/seed
// itself refuses anything without the correct ADMIN_SEED_SECRET.
export default function AdminSeedPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--page)] px-4">
      <div className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-[var(--ink-primary)]">One-time database setup</h1>
        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
          Paste the ADMIN_SEED_SECRET you set on Vercel, then run it. Safe to run more than
          once — it does nothing if the database is already seeded.
        </p>
        <SeedForm />
      </div>
    </main>
  );
}

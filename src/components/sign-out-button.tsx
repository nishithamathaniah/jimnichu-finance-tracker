import { signOutAction } from "@/app/actions/auth";

export function SignOutButton() {
  return (
    <form action={signOutAction}>
      <button
        type="submit"
        className="rounded-lg px-3 py-1.5 text-sm text-[var(--ink-secondary)] transition hover:bg-[var(--border)] hover:text-[var(--ink-primary)]"
      >
        Sign out
      </button>
    </form>
  );
}

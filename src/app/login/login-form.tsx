"use client";

import { useActionState } from "react";
import { loginAction } from "./actions";

export function LoginForm({ callbackUrl }: { callbackUrl: string }) {
  const [error, formAction, pending] = useActionState(loginAction, undefined);

  return (
    <form action={formAction} className="mt-6 flex flex-col gap-4">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <label className="flex flex-col gap-1 text-sm text-[var(--ink-secondary)]">
        Email
        <input
          type="email"
          name="email"
          required
          autoFocus
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-[var(--ink-primary)] outline-none focus:border-[var(--ink-primary)]"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm text-[var(--ink-secondary)]">
        Password
        <input
          type="password"
          name="password"
          required
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-[var(--ink-primary)] outline-none focus:border-[var(--ink-primary)]"
        />
      </label>
      {error && <p className="text-sm text-[var(--status-critical)]">{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="mt-2 rounded-lg bg-[var(--ink-primary)] text-[var(--page)] px-4 py-2 font-medium transition hover:opacity-90 disabled:opacity-60"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

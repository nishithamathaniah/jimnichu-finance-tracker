"use client";

import { useState } from "react";

type Result =
  | { alreadySeeded: true }
  | { alreadySeeded: false; nichu: { email: string; password: string }; jim: { email: string; password: string } }
  | { error: string };

export function SeedForm() {
  const [secret, setSecret] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  async function runSeed() {
    setPending(true);
    setResult(null);
    try {
      const res = await fetch("/api/admin/seed", {
        method: "POST",
        headers: { Authorization: `Bearer ${secret}` },
      });
      const body = await res.json();
      setResult(res.ok ? body : { error: body.error ?? `Request failed (${res.status})` });
    } catch {
      setResult({ error: "Network error — couldn't reach the app." });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-6 flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm text-[var(--ink-secondary)]">
        ADMIN_SEED_SECRET
        <input
          type="password"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          autoCapitalize="none"
          autoCorrect="off"
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-[var(--ink-primary)] outline-none focus:border-[var(--series-1)]"
        />
      </label>
      <button
        type="button"
        onClick={runSeed}
        disabled={pending || !secret}
        className="rounded-lg bg-[var(--series-1)] px-4 py-2 font-medium text-white transition hover:opacity-90 disabled:opacity-60"
      >
        {pending ? "Running…" : "Run seed"}
      </button>

      {result && "error" in result && <p className="text-sm text-[var(--status-critical)]">{result.error}</p>}

      {result && !("error" in result) && result.alreadySeeded && (
        <p className="text-sm text-[var(--ink-secondary)]">
          Already seeded — the database already has a user, so nothing was changed.
        </p>
      )}

      {result && !("error" in result) && !result.alreadySeeded && (
        <div className="rounded-lg border border-[var(--border)] p-4 text-sm text-[var(--ink-primary)]">
          <p className="font-medium">Seed complete — copy these now, they won&apos;t be shown again:</p>
          <p className="mt-3 font-mono text-xs break-all">
            Nichu — {result.nichu.email}
            <br />
            {result.nichu.password}
          </p>
          <p className="mt-3 font-mono text-xs break-all">
            Jim — {result.jim.email}
            <br />
            {result.jim.password}
          </p>
          <p className="mt-3 text-[var(--ink-secondary)]">
            Log in at /login, change both passwords, and update Jim&apos;s email to his real one.
          </p>
        </div>
      )}
    </div>
  );
}

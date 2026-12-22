"use client";

import { useState } from "react";

// Must match prisma/seed.ts / src/lib/seed.ts.
const NICHU_EMAIL = "nishithamathaniah@gmail.com";
const JIM_EMAIL = "jim@example.com";

type SeedResult =
  | { alreadySeeded: true }
  | { alreadySeeded: false; nichu: { email: string; password: string }; jim: { email: string; password: string } }
  | { error: string };

type ResetResult = { email: string; password: string } | { error: string };

// A tap-to-copy button beats manual text selection on mobile — selecting
// text off a web page easily grabs a stray leading/trailing space or
// newline, which then fails a byte-for-byte password compare on login.
function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="rounded-md border border-[var(--border)] px-2 py-1 text-xs font-medium text-[var(--ink-primary)] transition hover:opacity-80"
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function CredentialRow({ value }: { value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="font-mono text-xs break-all">{value}</span>
      <CopyButton text={value} />
    </div>
  );
}

type SyncResult = { added: string[] } | { error: string };

function SyncCategoriesButton({ secret }: { secret: string }) {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<SyncResult | null>(null);

  async function run() {
    setPending(true);
    setResult(null);
    try {
      const res = await fetch("/api/admin/sync-categories", {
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
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={run}
        disabled={pending || !secret}
        className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--ink-primary)] transition hover:opacity-80 disabled:opacity-60"
      >
        {pending ? "Syncing…" : "Sync default categories"}
      </button>
      {result && "error" in result && <p className="text-sm text-[var(--status-critical)]">{result.error}</p>}
      {result && !("error" in result) && (
        <p className="text-sm text-[var(--ink-secondary)]">
          {result.added.length === 0 ? "Nothing to add — already up to date." : `Added: ${result.added.join(", ")}`}
        </p>
      )}
    </div>
  );
}

function ResetButton({ label, email, secret }: { label: string; email: string; secret: string }) {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<ResetResult | null>(null);

  async function run() {
    setPending(true);
    setResult(null);
    try {
      const res = await fetch("/api/admin/reset-password", {
        method: "POST",
        headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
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
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={run}
        disabled={pending || !secret}
        className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--ink-primary)] transition hover:opacity-80 disabled:opacity-60"
      >
        {pending ? "Resetting…" : label}
      </button>
      {result && "error" in result && <p className="text-sm text-[var(--status-critical)]">{result.error}</p>}
      {result && !("error" in result) && (
        <div className="rounded-lg border border-[var(--border)] p-3">
          <CredentialRow value={result.email} />
          <div className="mt-2">
            <CredentialRow value={result.password} />
          </div>
        </div>
      )}
    </div>
  );
}

type ResetAllResult = { ok: true; nichuEmail: string; jimEmail: string } | { ok: false; error: string };

const WIPE_CONFIRM_PHRASE = "WIPE EVERYTHING";

function ResetAllDataButton({ secret }: { secret: string }) {
  const [confirmText, setConfirmText] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<ResetAllResult | null>(null);

  async function run() {
    setPending(true);
    setResult(null);
    try {
      const res = await fetch("/api/admin/reset-data", {
        method: "POST",
        headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: confirmText }),
      });
      const body = await res.json();
      setResult(res.ok ? body : { ok: false, error: body.error ?? `Request failed (${res.status})` });
    } catch {
      setResult({ ok: false, error: "Network error — couldn't reach the app." });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-[var(--status-critical)] p-3">
      <label className="flex flex-col gap-1 text-sm text-[var(--ink-secondary)]">
        Type &quot;{WIPE_CONFIRM_PHRASE}&quot; to enable the button
        <input
          type="text"
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          autoCapitalize="characters"
          autoCorrect="off"
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-[var(--ink-primary)] outline-none focus:border-[var(--status-critical)]"
        />
      </label>
      <button
        type="button"
        onClick={run}
        disabled={pending || !secret || confirmText !== WIPE_CONFIRM_PHRASE}
        className="rounded-lg bg-[var(--status-critical)] px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
      >
        {pending ? "Wiping and rebuilding…" : "Wipe everything and rebuild (keep logins)"}
      </button>
      {result && !result.ok && <p className="text-sm text-[var(--status-critical)]">{result.error}</p>}
      {result && result.ok && (
        <p className="text-sm text-[var(--ink-secondary)]">
          Done — rebuilt from scratch. Logins unchanged: {result.nichuEmail} and {result.jimEmail}.
        </p>
      )}
    </div>
  );
}

export function SeedForm() {
  const [secret, setSecret] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<SeedResult | null>(null);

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
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-[var(--ink-primary)] outline-none focus:border-[var(--accent)]"
        />
      </label>
      <button
        type="button"
        onClick={runSeed}
        disabled={pending || !secret}
        className="rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] px-4 py-2 font-medium transition hover:opacity-90 disabled:opacity-60"
      >
        {pending ? "Running…" : "Run seed"}
      </button>

      {result && "error" in result && <p className="text-sm text-[var(--status-critical)]">{result.error}</p>}

      {result && !("error" in result) && result.alreadySeeded && (
        <p className="text-sm text-[var(--ink-secondary)]">
          Already seeded — the database already has a user, so nothing was changed. If you can&apos;t
          log in with the credentials you were given, use &quot;Reset a password&quot; below instead.
        </p>
      )}

      {result && !("error" in result) && !result.alreadySeeded && (
        <div className="rounded-lg border border-[var(--border)] p-4 text-sm text-[var(--ink-primary)]">
          <p className="font-medium">
            Seed complete — use the Copy buttons below rather than selecting the text by hand
            (a stray space from a manual selection is the most common reason login then fails).
          </p>

          <div className="mt-3 flex flex-col gap-2">
            <p className="text-[var(--ink-secondary)]">Nichu</p>
            <CredentialRow value={result.nichu.email} />
            <CredentialRow value={result.nichu.password} />
          </div>

          <div className="mt-4 flex flex-col gap-2">
            <p className="text-[var(--ink-secondary)]">Jim</p>
            <CredentialRow value={result.jim.email} />
            <CredentialRow value={result.jim.password} />
          </div>

          <p className="mt-4 text-[var(--ink-secondary)]">
            Log in at /login, change both passwords, and update Jim&apos;s email to his real one.
          </p>
        </div>
      )}

      <div className="mt-6 border-t border-[var(--border)] pt-4">
        <p className="text-sm font-medium text-[var(--ink-primary)]">Sync default categories</p>
        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
          Adds any category from the code that isn&apos;t in the database yet (e.g. a new default
          category added after the initial seed) — existing categories are left untouched. Uses
          the same secret above.
        </p>
        <div className="mt-3">
          <SyncCategoriesButton secret={secret} />
        </div>
      </div>

      <div className="mt-6 border-t border-[var(--border)] pt-4">
        <p className="text-sm font-medium text-[var(--ink-primary)]">Reset a password</p>
        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
          If login isn&apos;t accepting the credentials you were given (whatever went wrong the first
          time), generate a fresh password here instead. Uses the same secret above.
        </p>
        <div className="mt-3 flex flex-col gap-3">
          <ResetButton label="Reset Nichu's password" email={NICHU_EMAIL} secret={secret} />
          <ResetButton label="Reset Jim's password" email={JIM_EMAIL} secret={secret} />
        </div>
      </div>

      <div className="mt-6 border-t border-[var(--border)] pt-4">
        <p className="text-sm font-medium text-[var(--status-critical)]">Wipe everything and rebuild</p>
        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
          Deletes every account, category, envelope, recurring rule, transaction, and loan, then
          rebuilds the household structure from scratch — the two logins above are left untouched.
          There is no undo. Uses the same secret above.
        </p>
        <div className="mt-3">
          <ResetAllDataButton secret={secret} />
        </div>
      </div>
    </div>
  );
}

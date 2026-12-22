import Link from "next/link";
import { SignOutButton } from "./sign-out-button";
import { MoreMenu } from "./more-menu";

export function NavBar({ userName }: { userName: string }) {
  return (
    <header className="sticky top-0 z-10 border-b border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-6">
          <span className="font-display text-base font-medium tracking-tight text-[var(--ink-primary)]">
            Jim &amp; Nichu
          </span>
          <nav className="flex items-center gap-1">
            <Link
              href="/"
              className="rounded-lg px-3 py-1.5 text-sm text-[var(--ink-secondary)] transition hover:bg-[var(--border)] hover:text-[var(--ink-primary)]"
            >
              Home
            </Link>
            <Link
              href="/accounts"
              className="rounded-lg px-3 py-1.5 text-sm text-[var(--ink-secondary)] transition hover:bg-[var(--border)] hover:text-[var(--ink-primary)]"
            >
              Accounts
            </Link>
            <MoreMenu />
          </nav>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-[var(--ink-muted)]">{userName}</span>
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}

import { SignOutButton } from "./sign-out-button";

// Just branding + account controls — Home/Accounts/More/Add all live
// in the fixed BottomNav now, not a row of text links up here.
export function NavBar({ userName }: { userName: string }) {
  return (
    <header className="sticky top-0 z-10 border-b border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <span className="font-display text-base font-medium tracking-tight text-[var(--ink-primary)]">
          Jim &amp; Nichu
        </span>
        <div className="flex items-center gap-3">
          <span className="text-sm text-[var(--ink-muted)]">{userName}</span>
          <SignOutButton />
        </div>
      </div>
    </header>
  );
}

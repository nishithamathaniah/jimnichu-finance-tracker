"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HomeIcon, WalletIcon, MenuDotsIcon, PlusIcon } from "./icons";

const ADD_ITEMS = [
  { href: "/transactions/new", label: "Transaction", hint: "Money in or out" },
  { href: "/transfers/new", label: "Transfer", hint: "Between your own accounts" },
  { href: "/income/other", label: "Other income", hint: "School work, a gift" },
];

const MORE_ITEMS = [
  { href: "/envelopes", label: "Goals" },
  { href: "/recurring", label: "Recurring" },
  { href: "/loans", label: "Loans" },
  { href: "/reports", label: "Reports" },
];

// A fixed bottom bar — Home, Accounts, a raised center FAB, More — is
// the layout every consumer finance app (Revolut, Monzo, Cash App,
// Google Pay) uses, instead of a row of text links across the top like
// an admin dashboard. The FAB opens a small sheet instead of needing
// its own page; "More" does the same for the screens opened rarely.
export function BottomNav() {
  const pathname = usePathname();
  const [sheet, setSheet] = useState<"add" | "more" | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sheet) return;
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setSheet(null);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [sheet]);

  const tab = (href: string, label: string, Icon: typeof HomeIcon) => {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
    return (
      <Link
        href={href}
        className="flex flex-1 flex-col items-center gap-1 py-2.5"
        style={{ color: active ? "var(--accent)" : "var(--ink-muted)" }}
      >
        <Icon className="h-5 w-5" />
        <span className="text-[11px] font-medium">{label}</span>
      </Link>
    );
  };

  return (
    <div ref={ref} className="fixed inset-x-0 bottom-0 z-30">
      {sheet && (
        <div className="card-shadow absolute inset-x-4 bottom-20 mx-auto max-w-sm overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] py-1.5">
          {(sheet === "add" ? ADD_ITEMS : MORE_ITEMS.map((m) => ({ ...m, hint: undefined }))).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSheet(null)}
              className="flex flex-col px-4 py-2.5 transition hover:bg-[var(--page)]"
            >
              <span className="text-sm text-[var(--ink-primary)]">{item.label}</span>
              {item.hint && <span className="text-xs text-[var(--ink-muted)]">{item.hint}</span>}
            </Link>
          ))}
        </div>
      )}

      <div className="border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur">
        <div className="relative mx-auto flex max-w-sm items-stretch">
          {tab("/", "Home", HomeIcon)}
          {tab("/accounts", "Accounts", WalletIcon)}

          <div className="flex flex-1 flex-col items-center justify-center">
            <button
              type="button"
              onClick={() => setSheet((s) => (s === "add" ? null : "add"))}
              aria-label="Add"
              className="card-shadow -mt-6 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] transition hover:opacity-90"
            >
              <PlusIcon className="h-6 w-6" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSheet((s) => (s === "more" ? null : "more"))}
            className="flex flex-1 flex-col items-center gap-1 py-2.5"
            style={{ color: sheet === "more" ? "var(--accent)" : "var(--ink-muted)" }}
          >
            <MenuDotsIcon className="h-5 w-5" />
            <span className="text-[11px] font-medium">More</span>
          </button>
        </div>
      </div>
    </div>
  );
}

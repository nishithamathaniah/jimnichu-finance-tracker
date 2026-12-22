"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/envelopes", label: "Goals", hint: "Emergency fund, vacation, wedding…" },
  { href: "/recurring", label: "Recurring", hint: "Bills, giving, due dates" },
  { href: "/loans", label: "Loans", hint: "Money owed between your own accounts" },
  { href: "/reports", label: "Reports", hint: "Trends and spend by category" },
];

// Goals / Recurring / Loans / Reports are all lower-frequency than
// Home and Accounts — folded into one menu instead of four more tabs
// competing for header space every single day.
export function MoreMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const isActive = ITEMS.some((i) => pathname.startsWith(i.href));

  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={`rounded-lg px-3 py-1.5 text-sm transition hover:bg-[var(--border)] ${
          isActive ? "text-[var(--ink-primary)]" : "text-[var(--ink-secondary)]"
        }`}
      >
        More
      </button>
      {open && (
        <div className="card-shadow absolute left-0 z-20 mt-2 w-60 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] py-1.5">
          {ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className="flex flex-col px-3.5 py-2 transition hover:bg-[var(--page)]"
            >
              <span className="text-sm text-[var(--ink-primary)]">{item.label}</span>
              <span className="text-xs text-[var(--ink-muted)]">{item.hint}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

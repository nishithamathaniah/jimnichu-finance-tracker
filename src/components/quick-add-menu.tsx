"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

const ITEMS = [
  { href: "/transactions/new", label: "Transaction", hint: "Money in or out" },
  { href: "/transfers/new", label: "Transfer", hint: "Between your own accounts" },
  { href: "/income/other", label: "Other income", hint: "School work, a gift" },
];

// One button instead of three competing for header space — the three
// things it used to take to get here (+ Transaction / + Transfer /
// + Other income) are now one tap away instead of needing their own
// row of buttons.
export function QuickAddMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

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
        className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] px-3.5 py-1.5 text-sm font-medium transition hover:opacity-90"
      >
        <span className="text-base leading-none">+</span> Add
      </button>
      {open && (
        <div className="card-shadow absolute right-0 z-20 mt-2 w-56 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] py-1.5">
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

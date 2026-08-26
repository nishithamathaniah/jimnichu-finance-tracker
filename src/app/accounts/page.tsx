import { prisma } from "@/lib/prisma";
import { getAccountBalances, getUnallocatedByAccount } from "@/lib/balances";
import { AccountCard } from "@/components/account-card";

export default async function AccountsPage() {
  const [accounts, balances, unallocated] = await Promise.all([
    prisma.account.findMany({ include: { owner: true }, orderBy: [{ ownerId: "asc" }, { sortOrder: "asc" }] }),
    getAccountBalances(),
    getUnallocatedByAccount(),
  ]);

  const byOwner = new Map<string, typeof accounts>();
  for (const a of accounts) {
    const list = byOwner.get(a.owner.name) ?? [];
    list.push(a);
    byOwner.set(a.owner.name, list);
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-lg font-semibold text-[var(--ink-primary)]">Accounts</h1>
      <p className="mt-1 text-xs text-[var(--ink-secondary)]">
        &quot;Available to spend&quot; already excludes money earmarked for bill reserves and
        goals in that account — it&apos;s the safe-to-spend number, not the raw balance.
      </p>
      {[...byOwner.entries()].map(([owner, list]) => (
        <section key={owner} className="mt-6">
          <h2 className="text-sm font-medium text-[var(--ink-secondary)]">{owner}</h2>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((a) => (
              <AccountCard
                key={a.id}
                id={a.id}
                bankName={a.bankName}
                nickname={a.nickname}
                ownerName={a.owner.name}
                purpose={a.purpose}
                balance={balances[a.id] ?? 0}
                isDormant={a.isDormant}
                availableToSpend={unallocated[a.id]}
              />
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}

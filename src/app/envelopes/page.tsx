import { prisma } from "@/lib/prisma";
import { getUnallocatedByAccount } from "@/lib/balances";
import { formatMoney } from "@/lib/format";
import { ENVELOPE_KINDS, type EnvelopeKind } from "@/lib/constants";
import { EnvelopeControls } from "./envelope-controls";

export default async function EnvelopesPage() {
  const [envelopes, unallocated] = await Promise.all([
    prisma.envelope.findMany({ include: { account: true }, orderBy: { sortOrder: "asc" } }),
    getUnallocatedByAccount(),
  ]);

  const byAccount = new Map<string, typeof envelopes>();
  for (const e of envelopes) {
    const list = byAccount.get(e.account.nickname) ?? [];
    list.push(e);
    byAccount.set(e.account.nickname, list);
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-lg font-semibold text-[var(--ink-primary)]">Goals &amp; reserves</h1>
      <p className="mt-1 text-sm text-[var(--ink-secondary)]">
        Virtual pots inside your real accounts. Bill-reserve pots (Electricity, Maintenance,
        Wifi) fill themselves automatically each month; everything else you allocate by hand
        whenever a Reserve or Big Goals deposit lands.
      </p>

      {[...byAccount.entries()].map(([accountNickname, list]) => (
        <section key={accountNickname} className="mt-8">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-semibold text-[var(--ink-primary)]">{accountNickname}</h2>
            {typeof unallocated[list[0].accountId] === "number" && (
              <p className="text-xs text-[var(--ink-muted)]">
                {formatMoney(unallocated[list[0].accountId])} unallocated in this account
              </p>
            )}
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {list.map((e) => (
              <div key={e.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm font-medium text-[var(--ink-primary)]">{e.name}</p>
                  <p className="text-[10px] uppercase tracking-wide text-[var(--ink-muted)]">
                    {ENVELOPE_KINDS[e.kind as EnvelopeKind] ?? e.kind}
                  </p>
                </div>
                <p className="mt-2 text-lg font-semibold text-[var(--ink-primary)]">
                  {formatMoney(e.currentAmount)}
                  {e.targetAmount ? (
                    <span className="text-sm font-normal text-[var(--ink-muted)]">
                      {" "}
                      / {formatMoney(e.targetAmount)}
                    </span>
                  ) : null}
                </p>
                {e.targetAmount ? (
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--gridline)]">
                    <div
                      className="h-full rounded-full bg-[var(--series-1)]"
                      style={{ width: `${Math.min(100, (e.currentAmount / e.targetAmount) * 100)}%` }}
                    />
                  </div>
                ) : null}
                <EnvelopeControls envelopeId={e.id} targetAmount={e.targetAmount} />
              </div>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}

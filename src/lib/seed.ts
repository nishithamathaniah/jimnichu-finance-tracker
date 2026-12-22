import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";

function randomPassword(): string {
  return crypto.randomBytes(9).toString("base64url"); // 12-char, url-safe
}

// The next occurrence of the given day-of-month — this month if it
// hasn't happened yet, otherwise next month. Default due date is the
// 10th for most bills; Cleaning Lady and Car Cleaning are the 1st.
function nextMonthlyDueOn(day: number, now: Date = new Date()): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), day, 0, 0, 0, 0);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  if (d <= today) {
    d.setMonth(d.getMonth() + 1);
  }
  return d;
}

// The full default category list — used both by the initial seed and by
// syncDefaultCategories (for adding new defaults to an already-seeded
// database without re-running the whole seed). monthlyBudget is a live
// spending ceiling (see src/lib/budgets.ts) for day-to-day categories;
// null for income/transfers and for the three multi-month bills, which
// are tracked by accrual envelopes instead (see buildHouseholdStructure).
const DEFAULT_CATEGORIES: { name: string; kind: string; reportGroup: string; monthlyBudget: number | null }[] = [
  { name: "Salary – Nichu", kind: "INCOME", reportGroup: "Other", monthlyBudget: null },
  { name: "Salary – Jim", kind: "INCOME", reportGroup: "Other", monthlyBudget: null },
  { name: "Other Income", kind: "INCOME", reportGroup: "Other", monthlyBudget: null },
  { name: "Account Transfer", kind: "TRANSFER", reportGroup: "Other", monthlyBudget: null },
  { name: "Church Giving", kind: "GIVING", reportGroup: "Giving", monthlyBudget: 5000 },
  { name: "Pastor Giving", kind: "GIVING", reportGroup: "Giving", monthlyBudget: 5000 },
  { name: "Rent", kind: "EXPENSE", reportGroup: "Housing", monthlyBudget: 21000 },
  { name: "Electricity (EB)", kind: "EXPENSE", reportGroup: "Bills", monthlyBudget: null },
  { name: "Maintenance", kind: "EXPENSE", reportGroup: "Bills", monthlyBudget: null },
  { name: "Wifi (ACT)", kind: "EXPENSE", reportGroup: "Bills", monthlyBudget: null },
  { name: "Cleaning Lady", kind: "EXPENSE", reportGroup: "Food & Household", monthlyBudget: 4500 },
  { name: "Food", kind: "EXPENSE", reportGroup: "Food & Household", monthlyBudget: 12000 },
  { name: "Car Cleaning", kind: "EXPENSE", reportGroup: "Transport", monthlyBudget: 2000 },
  { name: "Transport (Fuel & Toll)", kind: "EXPENSE", reportGroup: "Transport", monthlyBudget: 1500 },
  { name: "Leisure / Shopping", kind: "EXPENSE", reportGroup: "Other", monthlyBudget: 2000 },
  { name: "Other / Miscellaneous", kind: "EXPENSE", reportGroup: "Other", monthlyBudget: null },
];

export type SeedResult =
  | { alreadySeeded: true }
  | {
      alreadySeeded: false;
      nichu: { email: string; password: string };
      jim: { email: string; password: string };
    };

// Generates a fresh password for one user and returns it — for when the
// one-time credentials from seedDatabase were lost, mistyped, or garbled
// in copying (the seed only ever prints them once). Re-runnable any
// number of times; each call invalidates the previous password.
export async function resetUserPassword(
  prisma: PrismaClient,
  email: string,
): Promise<{ email: string; password: string } | null> {
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
  if (!user) return null;

  const password = randomPassword();
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(password, 12) },
  });
  return { email: user.email, password };
}

// Adds any category in DEFAULT_CATEGORIES that doesn't already exist (by
// name) to an already-seeded database — for a default category added
// after the initial seed ran, without re-seeding everything else. Safe
// to call repeatedly; already-present categories are left untouched.
export async function syncDefaultCategories(prisma: PrismaClient): Promise<{ added: string[] }> {
  const existing = await prisma.category.findMany({ select: { name: true } });
  const existingNames = new Set(existing.map((c) => c.name));
  const missing = DEFAULT_CATEGORIES.filter((def) => !existingNames.has(def.name));

  const maxSortOrder = await prisma.category.aggregate({ _max: { sortOrder: true } });
  let nextSortOrder = (maxSortOrder._max.sortOrder ?? 0) + 1;

  for (const def of missing) {
    await prisma.category.create({ data: { ...def, sortOrder: nextSortOrder++ } });
  }

  return { added: missing.map((def) => def.name) };
}

// Everything below Users: the account/category/envelope/recurring-rule
// structure for the household, built fresh for a given Nichu + Jim user
// pair. Shared by seedDatabase (brand-new database) and resetAllData
// (wipe and rebuild, keeping the existing two logins).
async function buildHouseholdStructure(
  prisma: PrismaClient,
  nichu: { id: string },
  jim: { id: string },
) {
  // --- Accounts --------------------------------------------------------
  // Nichu's salary and any irregular income (her dad's school work,
  // gifts) land straight here — this is the one account every monthly
  // budget and every bill payment comes out of, so "what's left in
  // Food this month" always means what's really spendable.
  const nichuIcici = await prisma.account.create({
    data: {
      ownerId: nichu.id,
      bankName: "ICICI",
      nickname: "Spending (ICICI)",
      purpose: "SPENDING",
      sortOrder: 2,
    },
  });
  // Holds only the three bills that aren't due every month (Electricity,
  // Maintenance, Wifi) — each accrues its share automatically between
  // due dates, so the money for a bill not due for another two months
  // never looks like spare cash. Paid directly from here when due; it
  // never needs to pass through ICICI first.
  const nichuHdfc = await prisma.account.create({
    data: {
      ownerId: nichu.id,
      bankName: "HDFC",
      nickname: "Bills Reserve (HDFC)",
      purpose: "BILLS_RESERVE",
      sortOrder: 1,
    },
  });
  // Long-term, not month-to-month: the matured PPF lump (set the real
  // amount via opening balance once you check it) plus every goal with
  // no monthly rhythm — vacation, wedding, a big purchase, a conference.
  const nichuSbi = await prisma.account.create({
    data: {
      ownerId: nichu.id,
      bankName: "SBI",
      nickname: "Long-term Savings & Goals (SBI)",
      purpose: "LONG_TERM_SAVINGS",
      sortOrder: 3,
    },
  });
  // Jim's salary lands here — no recurring rule targets it, since its
  // date isn't predictable (10th-26th); see recordJimSalaryAction. On
  // confirm, it splits: most of it sweeps to Nichu's ICICI as that
  // month's household spending money, the rest stays here as savings.
  const jimIndusind = await prisma.account.create({
    data: {
      ownerId: jim.id,
      bankName: "IndusInd",
      nickname: "Salary Landing (IndusInd)",
      purpose: "INCOME_LANDING",
      sortOrder: 4,
    },
  });
  // The family's savings pot — Jim's salary leftover lands here every
  // month and auto-fills Emergency Fund (₹1L) first, then Emergency
  // Buffer (₹4L), since those are the only two goals with a real target.
  const jimHdfc = await prisma.account.create({
    data: {
      ownerId: jim.id,
      bankName: "HDFC",
      nickname: "Family Savings (HDFC)",
      purpose: "RESERVE",
      sortOrder: 5,
    },
  });
  // Dormant — nothing left to do with this one; worth considering closing.
  await prisma.account.create({
    data: {
      ownerId: jim.id,
      bankName: "SBI",
      nickname: "Dormant (SBI) — consider closing",
      purpose: "UNUSED",
      isDormant: true,
      sortOrder: 6,
    },
  });

  // --- Categories --------------------------------------------------------
  const categories: Record<string, { id: string }> = {};
  for (const [i, def] of DEFAULT_CATEGORIES.entries()) {
    categories[def.name] = await prisma.category.create({
      data: { ...def, sortOrder: i },
    });
  }

  // --- Envelopes --------------------------------------------------------
  // Jim's HDFC: the two emergency pots, auto-filled in this order
  // (see distributeWaterfall) since both have a real target.
  await prisma.envelope.create({
    data: { name: "Emergency Fund", kind: "EMERGENCY_FUND", accountId: jimHdfc.id, targetAmount: 100000, sortOrder: 1 },
  });
  await prisma.envelope.create({
    data: { name: "Emergency Buffer", kind: "EMERGENCY_BUFFER", accountId: jimHdfc.id, targetAmount: 400000, sortOrder: 2 },
  });
  // Nichu's SBI: every long-horizon goal, hand-allocated since none of
  // them have a monthly rhythm or a fixed target to auto-fill toward.
  await prisma.envelope.create({
    data: { name: "Purchase Planning", kind: "PURCHASE_PLANNING", accountId: nichuSbi.id, sortOrder: 1 },
  });
  await prisma.envelope.create({
    data: { name: "Vacation Fund", kind: "VACATION", accountId: nichuSbi.id, sortOrder: 2 },
  });
  await prisma.envelope.create({
    data: { name: "Wedding Fund", kind: "WEDDING", accountId: nichuSbi.id, sortOrder: 3 },
  });
  await prisma.envelope.create({
    data: { name: "Big Purchase Fund", kind: "BIG_PURCHASE", accountId: nichuSbi.id, sortOrder: 4 },
  });
  await prisma.envelope.create({
    data: { name: "Conference Fund", kind: "CONFERENCE", accountId: nichuSbi.id, sortOrder: 5 },
  });
  // Nichu's HDFC: one envelope per multi-month bill — each quietly
  // accrues its monthly share and drains itself when the real bill is
  // paid, so this account always shows exactly what it's set aside for.
  const billEnvelopes: Record<string, { id: string }> = {};
  const billEnvelopeDefs = [
    { key: "electricity", name: "Electricity (EB)", sortOrder: 1 },
    { key: "maintenance", name: "Maintenance", sortOrder: 2 },
    { key: "wifi", name: "Wifi (ACT)", sortOrder: 3 },
  ];
  for (const def of billEnvelopeDefs) {
    billEnvelopes[def.key] = await prisma.envelope.create({
      data: { name: def.name, kind: "PERIODIC_BILL", accountId: nichuHdfc.id, sortOrder: def.sortOrder },
    });
  }

  // --- Recurring rules --------------------------------------------------
  // Neither salary is a recurring rule — both require a real bank
  // transfer only a person can confirm actually happened, so both are
  // recorded on demand: /income/nichu-salary and /income/jim-salary.

  // The three bills that aren't due every month: accrue on Nichu's HDFC,
  // paid from there directly when due. notifyEnabled bills text the
  // amount due via WhatsApp — see src/lib/reminders.ts.
  await prisma.recurringRule.create({
    data: {
      name: "Electricity (EB)",
      direction: "OUT",
      amount: 3500,
      accrualAmount: 1750,
      frequencyUnit: "MONTH",
      frequencyCount: 2,
      nextDueDate: nextMonthlyDueOn(10),
      categoryId: categories["Electricity (EB)"].id,
      sourceAccountId: nichuHdfc.id,
      envelopeId: billEnvelopes.electricity.id,
      notifyEnabled: true,
      notifyDaysBefore: 0,
    },
  });
  await prisma.recurringRule.create({
    data: {
      name: "Maintenance",
      direction: "OUT",
      amount: 9231,
      accrualAmount: 3077,
      frequencyUnit: "MONTH",
      frequencyCount: 3,
      nextDueDate: nextMonthlyDueOn(10),
      categoryId: categories["Maintenance"].id,
      sourceAccountId: nichuHdfc.id,
      envelopeId: billEnvelopes.maintenance.id,
      notifyEnabled: true,
      notifyDaysBefore: 0,
    },
  });
  await prisma.recurringRule.create({
    data: {
      name: "Wifi (ACT)",
      direction: "OUT",
      amount: 5422.4,
      accrualAmount: 1355.6,
      frequencyUnit: "MONTH",
      frequencyCount: 4,
      nextDueDate: nextMonthlyDueOn(10),
      categoryId: categories["Wifi (ACT)"].id,
      sourceAccountId: nichuHdfc.id,
      envelopeId: billEnvelopes.wifi.id,
      notifyEnabled: true,
      notifyDaysBefore: 0,
    },
  });

  // Every-month bills: paid straight out of ICICI, no envelope — once
  // confirmed paid, the plain expense transaction is what the Food-style
  // "remaining this month" view already counts against the budget above.
  await prisma.recurringRule.create({
    data: {
      name: "Rent",
      direction: "OUT",
      amount: 21000,
      accrualAmount: 21000,
      frequencyUnit: "MONTH",
      frequencyCount: 1,
      nextDueDate: nextMonthlyDueOn(10),
      categoryId: categories["Rent"].id,
      sourceAccountId: nichuIcici.id,
      notifyEnabled: true,
      notifyDaysBefore: 0,
    },
  });
  await prisma.recurringRule.create({
    data: {
      name: "Church Giving",
      direction: "OUT",
      amount: 5000,
      accrualAmount: 5000,
      frequencyUnit: "MONTH",
      frequencyCount: 1,
      nextDueDate: nextMonthlyDueOn(10),
      categoryId: categories["Church Giving"].id,
      sourceAccountId: nichuIcici.id,
      notifyEnabled: true,
      notifyDaysBefore: 0,
    },
  });
  await prisma.recurringRule.create({
    data: {
      name: "Pastor Giving",
      direction: "OUT",
      amount: 5000,
      accrualAmount: 5000,
      frequencyUnit: "MONTH",
      frequencyCount: 1,
      nextDueDate: nextMonthlyDueOn(10),
      categoryId: categories["Pastor Giving"].id,
      sourceAccountId: nichuIcici.id,
      notifyEnabled: true,
      notifyDaysBefore: 0,
    },
  });
  await prisma.recurringRule.create({
    data: {
      name: "Cleaning Lady",
      direction: "OUT",
      amount: 4500,
      accrualAmount: 4500,
      frequencyUnit: "MONTH",
      frequencyCount: 1,
      nextDueDate: nextMonthlyDueOn(1),
      categoryId: categories["Cleaning Lady"].id,
      sourceAccountId: nichuIcici.id,
      notifyEnabled: true,
      notifyDaysBefore: 0,
    },
  });
  await prisma.recurringRule.create({
    data: {
      name: "Car Cleaning",
      direction: "OUT",
      amount: 2000,
      accrualAmount: 2000,
      frequencyUnit: "MONTH",
      frequencyCount: 1,
      nextDueDate: nextMonthlyDueOn(1),
      categoryId: categories["Car Cleaning"].id,
      sourceAccountId: nichuIcici.id,
      notifyEnabled: true,
      notifyDaysBefore: 0,
    },
  });

  // Food, Transport, Leisure/Shopping, and Other Income have no fixed
  // due date or amount — just add them from the Transaction form as
  // they happen; their "remaining this month" is tracked live from
  // whatever's been logged against the category (see src/lib/budgets.ts).

  return { nichuIcici, nichuHdfc, nichuSbi, jimIndusind, jimHdfc };
}

// Shared by prisma/seed.ts (local/CLI) and /api/admin/seed (triggering a
// production seed from somewhere that *can* reach the database). Bails
// out whenever any user already exists, so it's safe to call more than
// once by accident — it never touches an already-seeded database.
export async function seedDatabase(prisma: PrismaClient): Promise<SeedResult> {
  const existing = await prisma.user.count();
  if (existing > 0) {
    return { alreadySeeded: true };
  }

  const nichuPassword = process.env.SEED_NICHU_PASSWORD ?? randomPassword();
  const jimPassword = process.env.SEED_JIM_PASSWORD ?? randomPassword();

  const nichu = await prisma.user.create({
    data: {
      name: "Nichu",
      email: "nishithamathaniah@gmail.com",
      passwordHash: await bcrypt.hash(nichuPassword, 12),
    },
  });

  const jim = await prisma.user.create({
    data: {
      name: "Jim",
      email: "jim@example.com", // TODO: change to Jim's real email after first login
      passwordHash: await bcrypt.hash(jimPassword, 12),
    },
  });

  await buildHouseholdStructure(prisma, nichu, jim);

  return {
    alreadySeeded: false,
    nichu: { email: nichu.email, password: nichuPassword },
    jim: { email: jim.email, password: jimPassword },
  };
}

export type ResetAllDataResult =
  | { ok: true; nichuEmail: string; jimEmail: string }
  | { ok: false; error: string };

// A full rebuild for a household that's already seeded: deletes every
// account, category, envelope (and its entries), recurring rule,
// transaction, and loan — then rebuilds all of it fresh from
// DEFAULT_CATEGORIES / buildHouseholdStructure. The two User rows (and
// their passwords) are left untouched, so both logins keep working.
// Deletes run child-table-first to satisfy foreign keys; there's no
// undo, which is the whole point when asked to start over.
export async function resetAllData(prisma: PrismaClient): Promise<ResetAllDataResult> {
  const users = await prisma.user.findMany({ orderBy: { createdAt: "asc" } });
  const nichu = users.find((u) => u.name === "Nichu");
  const jim = users.find((u) => u.name === "Jim");
  if (!nichu || !jim) {
    return { ok: false, error: "Couldn't find both a 'Nichu' and a 'Jim' user — nothing was changed." };
  }

  await prisma.loanEntry.deleteMany({});
  await prisma.envelopeEntry.deleteMany({});
  await prisma.transaction.deleteMany({});
  await prisma.loan.deleteMany({});
  await prisma.recurringRule.deleteMany({});
  await prisma.envelope.deleteMany({});
  await prisma.account.deleteMany({});
  await prisma.category.deleteMany({});

  await buildHouseholdStructure(prisma, nichu, jim);

  return { ok: true, nichuEmail: nichu.email, jimEmail: jim.email };
}

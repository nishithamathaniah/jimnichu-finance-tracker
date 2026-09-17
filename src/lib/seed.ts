import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";

function randomPassword(): string {
  return crypto.randomBytes(9).toString("base64url"); // 12-char, url-safe
}

// The next occurrence of the given day-of-month — this month if it
// hasn't happened yet, otherwise next month. Default due date is the
// 10th for most bills; Mom's SIP is the 5th (see call sites below).
function nextMonthlyDueOn(day: number, now: Date = new Date()): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), day, 0, 0, 0, 0);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  if (d <= today) {
    d.setMonth(d.getMonth() + 1);
  }
  return d;
}

// The 1st of the month after next — e.g. subscribing in August gives an
// October 1st first bill, matching "a new subscription's first payment
// falls due after a full month of service, billed on the 1st."
function firstOfMonthAfterNext(): Date {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + 2);
  d.setHours(0, 0, 0, 0);
  return d;
}

// The full default category list — used both by the initial seed and by
// syncDefaultCategories (for adding new defaults to an already-seeded
// database without re-running the whole seed).
export const DEFAULT_CATEGORIES: { name: string; kind: string; reportGroup: string }[] = [
  { name: "Salary – Nichu", kind: "INCOME", reportGroup: "Other" },
  { name: "Salary – Jim", kind: "INCOME", reportGroup: "Other" },
  { name: "Other Income", kind: "INCOME", reportGroup: "Other" },
  { name: "Account Transfer", kind: "TRANSFER", reportGroup: "Other" },
  { name: "Church Giving", kind: "GIVING", reportGroup: "Giving" },
  { name: "Giving – Jesu Anna", kind: "GIVING", reportGroup: "Giving" },
  { name: "Rent", kind: "EXPENSE", reportGroup: "Housing" },
  { name: "Electricity (EB)", kind: "EXPENSE", reportGroup: "Bills" },
  { name: "Maintenance", kind: "EXPENSE", reportGroup: "Bills" },
  { name: "Wifi (ACT)", kind: "EXPENSE", reportGroup: "Bills" },
  { name: "Drinking Water", kind: "EXPENSE", reportGroup: "Food & Household" },
  { name: "Water Tanker / Top-up", kind: "EXPENSE", reportGroup: "Food & Household" },
  { name: "Food Subscription", kind: "EXPENSE", reportGroup: "Food & Household" },
  { name: "Eating Out / Ordering In", kind: "EXPENSE", reportGroup: "Food & Household" },
  { name: "Fruits", kind: "EXPENSE", reportGroup: "Food & Household" },
  { name: "Nuts & Seeds", kind: "EXPENSE", reportGroup: "Food & Household" },
  { name: "Snacks", kind: "EXPENSE", reportGroup: "Food & Household" },
  { name: "Desserts", kind: "EXPENSE", reportGroup: "Food & Household" },
  { name: "Ironing", kind: "EXPENSE", reportGroup: "Personal Care" },
  { name: "Aloe Vera Gel", kind: "EXPENSE", reportGroup: "Personal Care" },
  { name: "Fuel", kind: "EXPENSE", reportGroup: "Transport" },
  { name: "Toll", kind: "EXPENSE", reportGroup: "Transport" },
  { name: "Car Cleaning", kind: "EXPENSE", reportGroup: "Transport" },
  { name: "Birthdays & Anniversaries", kind: "EXPENSE", reportGroup: "Occasions" },
  { name: "Conferences", kind: "EXPENSE", reportGroup: "Occasions" },
  { name: "Other / Miscellaneous", kind: "EXPENSE", reportGroup: "Other" },
  { name: "Mom's SIP (Passthrough)", kind: "CUSTODIAL", reportGroup: "Other" },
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

// Shared by prisma/seed.ts (local/CLI) and /api/admin/seed (triggering a
// production seed from somewhere that *can* reach the database, since
// most of the app's own account creation uses plain `create` rather than
// `upsert` — running this twice would duplicate accounts/categories/
// envelopes/rules. Bailing out whenever any user already exists keeps
// it safe to call more than once by accident.
export async function seedDatabase(prisma: PrismaClient): Promise<SeedResult> {
  const existing = await prisma.user.count();
  if (existing > 0) {
    return { alreadySeeded: true };
  }

  // --- Users ---------------------------------------------------------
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

  // --- Accounts --------------------------------------------------------
  // Nichu's salary lands here — no recurring rule targets it, since it's
  // a manual transfer confirmed via /income/nichu-salary, not an
  // automatic one (see that action).
  await prisma.account.create({
    data: {
      ownerId: nichu.id,
      bankName: "HDFC",
      nickname: "Salary Landing (HDFC)",
      purpose: "INCOME_LANDING",
      sortOrder: 1,
    },
  });
  const nichuIcici = await prisma.account.create({
    data: {
      ownerId: nichu.id,
      bankName: "ICICI",
      nickname: "Household Ops (ICICI)",
      purpose: "HOUSEHOLD_OPS",
      sortOrder: 2,
    },
  });
  // Joint — not personal to either of you. Holds the matured PPF lump
  // (amount unknown, set it via opening balance once you check) plus
  // every goal that doesn't have a fixed target: giving/seed, purchase
  // planning, vacation, wedding, big purchase, conferences.
  const nichuSbi = await prisma.account.create({
    data: {
      ownerId: nichu.id,
      bankName: "SBI",
      nickname: "Joint Savings & Goals (SBI)",
      purpose: "JOINT_GOALS",
      sortOrder: 3,
    },
  });
  // Jim's salary lands here — no recurring rule targets it, since its
  // date isn't predictable; see actions/income.ts's recordJimSalaryAction.
  await prisma.account.create({
    data: {
      ownerId: jim.id,
      bankName: "IndusInd",
      nickname: "Salary Landing (IndusInd)",
      purpose: "INCOME_LANDING",
      sortOrder: 4,
    },
  });
  // Joint emergency money — arrives here, auto-fills Emergency Fund
  // (₹1L) first, then overflows into Emergency Buffer (₹4L). See
  // recordJimSalaryAction / src/lib/waterfall.ts.
  const jimHdfc = await prisma.account.create({
    data: {
      ownerId: jim.id,
      bankName: "HDFC",
      nickname: "Reserve — Emergency Fund & Buffer (HDFC)",
      purpose: "RESERVE",
      sortOrder: 5,
    },
  });
  // No longer holds any goals (those moved to the joint SBI account) —
  // nothing left to do with this one; worth considering closing it.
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
  // Jim's HDFC holds ONLY the two emergency pots — both have real
  // targets, so an incoming lump sum can be auto-filled in this order
  // (see distributeWaterfall): Emergency Fund tops up to ₹1L first,
  // then anything left over goes to Emergency Buffer up to ₹4L.
  await prisma.envelope.create({
    data: { name: "Emergency Fund", kind: "EMERGENCY_FUND", accountId: jimHdfc.id, targetAmount: 100000, sortOrder: 1 },
  });
  await prisma.envelope.create({
    data: { name: "Emergency Buffer", kind: "EMERGENCY_BUFFER", accountId: jimHdfc.id, targetAmount: 400000, sortOrder: 2 },
  });
  // The joint SBI account holds every goal without a fixed target —
  // these stay hand-allocated (Goals page) since there's no target to
  // auto-fill toward.
  await prisma.envelope.create({
    data: { name: "Giving / Seed Fund", kind: "GIVING_SEED", accountId: nichuSbi.id, sortOrder: 1 },
  });
  await prisma.envelope.create({
    data: { name: "Purchase Planning", kind: "PURCHASE_PLANNING", accountId: nichuSbi.id, sortOrder: 2 },
  });
  await prisma.envelope.create({
    data: { name: "Vacation Fund", kind: "VACATION", accountId: nichuSbi.id, sortOrder: 3 },
  });
  await prisma.envelope.create({
    data: { name: "Wedding Fund", kind: "WEDDING", accountId: nichuSbi.id, sortOrder: 4 },
  });
  await prisma.envelope.create({
    data: { name: "Big Purchase Fund", kind: "BIG_PURCHASE", accountId: nichuSbi.id, sortOrder: 5 },
  });
  await prisma.envelope.create({
    data: { name: "Conference Fund", kind: "CONFERENCE", accountId: nichuSbi.id, sortOrder: 6 },
  });
  // One envelope per periodic bill — each self-manages: it accrues its
  // monthly share automatically and drains itself when the bill is
  // actually paid, so every account always shows exactly what its money
  // is earmarked for (see src/lib/recurring.ts).
  const billEnvelopes: Record<string, { id: string }> = {};
  const billEnvelopeDefs = [
    { key: "rent", name: "Rent", sortOrder: 9 },
    { key: "churchGiving", name: "Church Giving", sortOrder: 10 },
    { key: "jesuAnnaGiving", name: "Giving – Jesu Anna", sortOrder: 11 },
    { key: "electricity", name: "Electricity (EB)", sortOrder: 12 },
    { key: "maintenance", name: "Maintenance", sortOrder: 13 },
    { key: "wifi", name: "Wifi (ACT)", sortOrder: 14 },
    { key: "carCleaning", name: "Car Cleaning", sortOrder: 15 },
  ];
  for (const def of billEnvelopeDefs) {
    billEnvelopes[def.key] = await prisma.envelope.create({
      data: {
        name: def.name,
        kind: "PERIODIC_BILL",
        accountId: nichuIcici.id,
        sortOrder: def.sortOrder,
      },
    });
  }

  // --- Recurring rules --------------------------------------------------
  // Neither salary is a recurring rule — both require a real bank
  // transfer only a person can confirm actually happened, so both are
  // recorded on demand: /income/nichu-salary and /income/jim-salary.
  // Jim's is additionally unpredictable in timing (10th-26th); Nichu's
  // lands reliably on the 1st but is still a manual transfer, not an
  // automatic one, so it gets the same honest treatment.

  // Household bills (all out of ICICI). Real due dates: the 10th of the
  // month by default, except Mom's SIP (5th) and Car Cleaning (1st).
  // notifyEnabled bills text the amount due via WhatsApp — see
  // src/lib/reminders.ts and the daily cron in src/app/api/cron/reminders.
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
      envelopeId: billEnvelopes.rent.id,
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
      envelopeId: billEnvelopes.churchGiving.id,
      notifyEnabled: true,
      notifyDaysBefore: 0,
    },
  });
  await prisma.recurringRule.create({
    data: {
      name: "Giving – Jesu Anna",
      direction: "OUT",
      amount: 5000,
      accrualAmount: 5000,
      frequencyUnit: "MONTH",
      frequencyCount: 1,
      nextDueDate: nextMonthlyDueOn(10),
      categoryId: categories["Giving – Jesu Anna"].id,
      sourceAccountId: nichuIcici.id,
      envelopeId: billEnvelopes.jesuAnnaGiving.id,
      notifyEnabled: true,
      notifyDaysBefore: 0,
    },
  });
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
      sourceAccountId: nichuIcici.id,
      envelopeId: billEnvelopes.electricity.id,
      notifyEnabled: true,
      notifyDaysBefore: 0,
    },
  });
  await prisma.recurringRule.create({
    data: {
      name: "Maintenance",
      direction: "OUT",
      amount: 9222,
      accrualAmount: 3074,
      frequencyUnit: "MONTH",
      frequencyCount: 3,
      nextDueDate: nextMonthlyDueOn(10),
      categoryId: categories["Maintenance"].id,
      sourceAccountId: nichuIcici.id,
      envelopeId: billEnvelopes.maintenance.id,
      notifyEnabled: true,
      notifyDaysBefore: 0,
    },
  });
  await prisma.recurringRule.create({
    data: {
      name: "Wifi (ACT)",
      direction: "OUT",
      amount: 4067.46,
      accrualAmount: 1016.87,
      frequencyUnit: "MONTH",
      frequencyCount: 4,
      nextDueDate: nextMonthlyDueOn(10),
      categoryId: categories["Wifi (ACT)"].id,
      sourceAccountId: nichuIcici.id,
      envelopeId: billEnvelopes.wifi.id,
      notifyEnabled: true,
      notifyDaysBefore: 0,
    },
  });
  await prisma.recurringRule.create({
    data: {
      name: "Mom's SIP (Passthrough)",
      direction: "OUT",
      amount: 5000,
      accrualAmount: 5000,
      frequencyUnit: "MONTH",
      frequencyCount: 1,
      nextDueDate: nextMonthlyDueOn(5),
      categoryId: categories["Mom's SIP (Passthrough)"].id,
      sourceAccountId: nichuIcici.id,
      isCustodial: true,
    },
  });

  // New from this month: a car cleaning subscription. First bill lands
  // a full month after subscribing (1st of the month after next), with
  // a reminder the evening before — "start the reminder from September
  // end" for an October 1st bill, generalized to whenever this is seeded.
  await prisma.recurringRule.create({
    data: {
      name: "Car Cleaning",
      direction: "OUT",
      amount: 1000,
      accrualAmount: 1000,
      frequencyUnit: "MONTH",
      frequencyCount: 1,
      nextDueDate: firstOfMonthAfterNext(),
      categoryId: categories["Car Cleaning"].id,
      sourceAccountId: nichuIcici.id,
      envelopeId: billEnvelopes.carCleaning.id,
      notifyEnabled: true,
      notifyDaysBefore: 1,
    },
  });

  // Food subscription (weekly lunch for Nichu + dinner for both) isn't
  // seeded yet — its amount wasn't given. Once you have it, this becomes:
  //   direction: "OUT", frequencyUnit: "WEEK", frequencyCount: 1,
  //   nextDueDate: <next Sunday>, notifyEnabled: true, notifyDaysBefore: 0,
  //   envelopeId: <a new PERIODIC_BILL envelope on Household Ops>
  // Add it from the Recurring page, or tell me the amount and I'll seed it.

  return {
    alreadySeeded: false,
    nichu: { email: nichu.email, password: nichuPassword },
    jim: { email: jim.email, password: jimPassword },
  };
}

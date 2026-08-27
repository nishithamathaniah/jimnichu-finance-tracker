import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";

const prisma = new PrismaClient();

function randomPassword(): string {
  return crypto.randomBytes(9).toString("base64url"); // 12-char, url-safe
}

function dateOf(daysFromNow: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  d.setHours(0, 0, 0, 0);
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

async function main() {
  // --- Users ---------------------------------------------------------
  const nichuPassword = process.env.SEED_NICHU_PASSWORD ?? randomPassword();
  const jimPassword = process.env.SEED_JIM_PASSWORD ?? randomPassword();

  const nichu = await prisma.user.upsert({
    where: { email: "nishithamathaniah@gmail.com" },
    update: {},
    create: {
      name: "Nichu",
      email: "nishithamathaniah@gmail.com",
      passwordHash: await bcrypt.hash(nichuPassword, 12),
    },
  });

  const jim = await prisma.user.upsert({
    where: { email: "jim@example.com" },
    update: {},
    create: {
      name: "Jim",
      email: "jim@example.com", // TODO: change to Jim's real email after first login
      passwordHash: await bcrypt.hash(jimPassword, 12),
    },
  });

  // --- Accounts --------------------------------------------------------
  const nichuHdfc = await prisma.account.create({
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
  const nichuSbi = await prisma.account.create({
    data: {
      ownerId: nichu.id,
      bankName: "SBI",
      nickname: "Savings (SBI) — matured PPF balance",
      purpose: "LONG_TERM",
      isDormant: true,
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
  const jimHdfc = await prisma.account.create({
    data: {
      ownerId: jim.id,
      bankName: "HDFC",
      nickname: "Reserve — Emergency / Giving / Purchases (HDFC)",
      purpose: "RESERVE",
      sortOrder: 5,
    },
  });
  const jimSbi = await prisma.account.create({
    data: {
      ownerId: jim.id,
      bankName: "SBI",
      nickname: "Big Goals — Vacation / Wedding / Purchases (SBI)",
      purpose: "BIG_GOALS",
      sortOrder: 6,
    },
  });

  // --- Categories --------------------------------------------------------
  const categoryDefs: { name: string; kind: string; reportGroup: string }[] = [
    { name: "Salary – Nichu", kind: "INCOME", reportGroup: "Other" },
    { name: "Salary – Jim", kind: "INCOME", reportGroup: "Other" },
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
    { name: "Mom's SIP (Passthrough)", kind: "CUSTODIAL", reportGroup: "Other" },
  ];
  const categories: Record<string, { id: string }> = {};
  for (const [i, def] of categoryDefs.entries()) {
    categories[def.name] = await prisma.category.create({
      data: { ...def, sortOrder: i },
    });
  }

  // --- Envelopes --------------------------------------------------------
  const emergencyFund = await prisma.envelope.create({
    data: { name: "Emergency Fund", kind: "EMERGENCY_FUND", accountId: jimHdfc.id, targetAmount: 100000, sortOrder: 1 },
  });
  const emergencyBuffer = await prisma.envelope.create({
    data: { name: "Emergency Buffer", kind: "EMERGENCY_BUFFER", accountId: jimHdfc.id, targetAmount: 400000, sortOrder: 2 },
  });
  await prisma.envelope.create({
    data: { name: "Giving / Seed Fund", kind: "GIVING_SEED", accountId: jimHdfc.id, sortOrder: 3 },
  });
  await prisma.envelope.create({
    data: { name: "Purchase Planning", kind: "PURCHASE_PLANNING", accountId: jimHdfc.id, sortOrder: 4 },
  });
  await prisma.envelope.create({
    data: { name: "Vacation Fund", kind: "VACATION", accountId: jimSbi.id, sortOrder: 5 },
  });
  await prisma.envelope.create({
    data: { name: "Wedding Fund", kind: "WEDDING", accountId: jimSbi.id, sortOrder: 6 },
  });
  await prisma.envelope.create({
    data: { name: "Big Purchase Fund", kind: "BIG_PURCHASE", accountId: jimSbi.id, sortOrder: 7 },
  });
  await prisma.envelope.create({
    data: { name: "Conference Fund", kind: "CONFERENCE", accountId: jimSbi.id, sortOrder: 8 },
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
  void emergencyFund;
  void emergencyBuffer;

  // --- Recurring rules --------------------------------------------------
  // Salary + sweeps
  await prisma.recurringRule.create({
    data: {
      name: "Salary – Nichu",
      direction: "IN",
      amount: 20000,
      accrualAmount: 20000,
      frequencyUnit: "MONTH",
      frequencyCount: 1,
      nextDueDate: dateOf(0),
      categoryId: categories["Salary – Nichu"].id,
      sourceAccountId: nichuHdfc.id,
    },
  });
  await prisma.recurringRule.create({
    data: {
      name: "Nichu → Household Ops sweep",
      direction: "TRANSFER",
      amount: 10000,
      accrualAmount: 10000,
      frequencyUnit: "MONTH",
      frequencyCount: 1,
      nextDueDate: dateOf(0),
      categoryId: categories["Account Transfer"].id,
      sourceAccountId: nichuHdfc.id,
      destinationAccountId: nichuIcici.id,
    },
  });
  await prisma.recurringRule.create({
    data: {
      name: "Nichu → Personal savings sweep",
      direction: "TRANSFER",
      amount: 10000,
      accrualAmount: 10000,
      frequencyUnit: "MONTH",
      frequencyCount: 1,
      nextDueDate: dateOf(0),
      categoryId: categories["Account Transfer"].id,
      sourceAccountId: nichuHdfc.id,
      destinationAccountId: nichuSbi.id,
    },
  });
  // Jim's salary is NOT modeled as a recurring rule — it genuinely lands
  // on a different day each month (10th to 26th), so a guessed due date
  // would just be wrong most months. Instead it's recorded on demand from
  // /income/jim-salary the day it actually arrives (see that action for
  // the same salary-in + household/reserve sweep this used to automate).

  // Household bills (all out of ICICI). Due dates are staggered a few
  // days after the money lands (not the same day) so each bill's
  // envelope has a real, visible "earmarked, not yet paid" window every
  // month instead of accruing and draining in the same instant.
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
      nextDueDate: dateOf(4),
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
      nextDueDate: dateOf(4),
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
      nextDueDate: dateOf(4),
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
      nextDueDate: dateOf(60),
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
      nextDueDate: dateOf(90),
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
      nextDueDate: dateOf(120),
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
      nextDueDate: dateOf(0),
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

  console.log("\nSeed complete.\n");
  console.log("Login credentials (change these passwords immediately after first login):");
  console.log(`  Nichu — ${nichu.email} / ${nichuPassword}`);
  console.log(`  Jim   — ${jim.email} / ${jimPassword}  (update this email to Jim's real one)`);
  console.log("\nOpening balances were seeded as 0 for every account — set the real");
  console.log("current balance for each one from the Accounts page after logging in.\n");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

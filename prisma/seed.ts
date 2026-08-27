import { PrismaClient } from "@prisma/client";
import { seedDatabase } from "../src/lib/seed";

const prisma = new PrismaClient();

async function main() {
  const result = await seedDatabase(prisma);

  if (result.alreadySeeded) {
    console.log("\nDatabase already has at least one user — skipped seeding to avoid duplicates.\n");
    return;
  }

  console.log("\nSeed complete.\n");
  console.log("Login credentials (change these passwords immediately after first login):");
  console.log(`  Nichu — ${result.nichu.email} / ${result.nichu.password}`);
  console.log(`  Jim   — ${result.jim.email} / ${result.jim.password}  (update this email to Jim's real one)`);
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

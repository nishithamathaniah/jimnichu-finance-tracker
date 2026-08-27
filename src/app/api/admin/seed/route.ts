import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { seedDatabase } from "@/lib/seed";

// One-time production bootstrap: creates the two users, six accounts,
// categories, envelopes, and recurring rules described in prisma/seed.ts
// via a plain HTTPS call instead of a direct database connection — useful
// when whatever's triggering this can't open a raw Postgres connection to
// the production database but can reach the deployed app itself.
// Protected by ADMIN_SEED_SECRET so it can't be hit by anyone else, and
// self-guards against duplicating data if called more than once (see
// seedDatabase — it no-ops once any user exists).
export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (!process.env.ADMIN_SEED_SECRET || authHeader !== `Bearer ${process.env.ADMIN_SEED_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await seedDatabase(prisma);
  return NextResponse.json(result);
}

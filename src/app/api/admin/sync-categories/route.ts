import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { syncDefaultCategories } from "@/lib/seed";

// Adds any category from src/lib/seed.ts's DEFAULT_CATEGORIES that
// doesn't exist yet in an already-seeded database — for adding a new
// default category (e.g. "Other Income") after the initial seed already
// ran. Same ADMIN_SEED_SECRET protection as the other /api/admin routes.
export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (!process.env.ADMIN_SEED_SECRET || authHeader !== `Bearer ${process.env.ADMIN_SEED_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await syncDefaultCategories(prisma);
  return NextResponse.json(result);
}

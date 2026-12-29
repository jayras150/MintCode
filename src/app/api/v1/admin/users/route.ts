import { NextRequest, NextResponse } from "next/server";
import { desc, ilike, or } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { adminNotFoundResponse, requireAdminOrNull } from "@/lib/admin-guard";

export async function GET(request: NextRequest) {
  const admin = await requireAdminOrNull();
  if (!admin) return adminNotFoundResponse();

  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const db = getDb();

  const baseSelect = {
    id: schema.users.id,
    email: schema.users.email,
    name: schema.users.name,
    planTier: schema.users.planTier,
    platformRole: schema.users.platformRole,
    status: schema.users.status,
    phoneVerifiedAt: schema.users.phoneVerifiedAt,
    trialClaimedAt: schema.users.trialClaimedAt,
    createdAt: schema.users.createdAt,
  };

  const rows = query
    ? await db
        .select(baseSelect)
        .from(schema.users)
        .where(
          or(
            ilike(schema.users.email, `%${query}%`),
            ilike(schema.users.name, `%${query}%`)
          )
        )
        .orderBy(desc(schema.users.createdAt))
        .limit(50)
    : await db
        .select(baseSelect)
        .from(schema.users)
        .orderBy(desc(schema.users.createdAt))
        .limit(50);

  return NextResponse.json({ users: rows }, { status: 200 });
}

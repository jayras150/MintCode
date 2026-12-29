import { auth } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { PlanTier } from "./models";

export interface CurrentAppUser {
  id: string;
  authProviderId: string;
  email: string;
  planTier: PlanTier;
  platformRole: "user" | "admin" | "super_admin";
  status: "active" | "suspended";
  phoneVerifiedAt: Date | null;
  trialClaimedAt: Date | null;
}

/**
 * Mengambil record user aktif dari Nile Postgres berdasarkan sesi Clerk server-side.
 * Mengembalikan null bila belum login, DB belum siap, atau user belum tersinkron.
 */
export async function getCurrentAppUser(): Promise<CurrentAppUser | null> {
  if (!process.env.CLERK_SECRET_KEY || !process.env.DATABASE_URL) {
    return null;
  }

  try {
    const { userId } = await auth();
    if (!userId) return null;

    const db = getDb();
    const rows = await db
      .select({
        id: schema.users.id,
        authProviderId: schema.users.authProviderId,
        email: schema.users.email,
        planTier: schema.users.planTier,
        platformRole: schema.users.platformRole,
        status: schema.users.status,
        phoneVerifiedAt: schema.users.phoneVerifiedAt,
        trialClaimedAt: schema.users.trialClaimedAt,
      })
      .from(schema.users)
      .where(eq(schema.users.authProviderId, userId))
      .limit(1);

    return rows[0] ?? null;
  } catch {
    return null;
  }
}

/**
 * Resolve paket pengguna secara server-side (fail-closed ke "free").
 * JANGAN pernah mempercayai header/query/body dari client untuk menentukan paket.
 */
export async function resolveServerUserPlan(): Promise<PlanTier> {
  const user = await getCurrentAppUser();
  if (!user || user.status !== "active") {
    return "free";
  }
  return user.planTier;
}

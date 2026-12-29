import { NextResponse } from "next/server";
import { count, eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { adminNotFoundResponse, requireAdminOrNull } from "@/lib/admin-guard";

export async function GET() {
  const admin = await requireAdminOrNull();
  if (!admin) return adminNotFoundResponse();

  const db = getDb();

  const [
    usersCountRows,
    projectsCountRows,
    openReportsRows,
    activeProvidersRows,
    revenueRows,
  ] = await Promise.all([
    db.select({ total: count() }).from(schema.users),
    db.select({ total: count() }).from(schema.projects),
    db
      .select({ total: count() })
      .from(schema.abuseReports)
      .where(eq(schema.abuseReports.status, "open")),
    db
      .select({ total: count() })
      .from(schema.llmProviders)
      .where(eq(schema.llmProviders.isActive, true)),
    db
      .select({
        totalIdr: sql<number>`coalesce(sum(${schema.paymentTransactions.amountIdr}), 0)`,
      })
      .from(schema.paymentTransactions)
      .where(eq(schema.paymentTransactions.status, "PAID")),
  ]);

  return NextResponse.json(
    {
      kpi: {
        totalUsers: Number(usersCountRows[0]?.total ?? 0),
        totalProjects: Number(projectsCountRows[0]?.total ?? 0),
        openAbuseReports: Number(openReportsRows[0]?.total ?? 0),
        activeLlmProviders: Number(activeProvidersRows[0]?.total ?? 0),
        paidRevenueIdr: Number(revenueRows[0]?.totalIdr ?? 0),
      },
    },
    { status: 200 }
  );
}

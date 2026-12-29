import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = randomUUID();
  const { id: projectId } = await context.params;

  if (process.env.DATABASE_URL && UUID_REGEX.test(projectId)) {
    try {
      const db = getDb();
      const versions = await db
        .select({
          id: schema.projectVersions.id,
          versionNumber: schema.projectVersions.versionNumber,
          diffSummary: schema.projectVersions.diffSummary,
          createdAt: schema.projectVersions.createdAt,
        })
        .from(schema.projectVersions)
        .where(eq(schema.projectVersions.projectId, projectId))
        .orderBy(desc(schema.projectVersions.versionNumber));

      return NextResponse.json({ projectId, versions, requestId }, { status: 200 });
    } catch {
      return NextResponse.json(
        {
          error: {
            code: "VERSIONS_FETCH_FAILED",
            message: "Gagal mengambil riwayat versi proyek.",
            requestId,
          },
        },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    {
      projectId,
      versions: [
        {
          id: "v0-starter",
          versionNumber: 0,
          diffSummary: "Starter snapshot v0",
          createdAt: new Date().toISOString(),
        },
      ],
      requestId,
    },
    { status: 200 }
  );
}

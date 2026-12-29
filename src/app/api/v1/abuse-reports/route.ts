import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { z } from "zod";
import { getDb, schema } from "@/db";

const abuseReportSchema = z.object({
  projectId: z.string().uuid(),
  reporterEmail: z.string().email().optional(),
  reason: z.string().trim().min(5).max(1000),
});

export async function POST(request: NextRequest) {
  const requestId = randomUUID();

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_JSON",
          message: "Body request tidak valid.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const parsed = abuseReportSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "projectId (UUID) dan reason (min. 5 karakter) wajib diisi.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  if (process.env.DATABASE_URL) {
    try {
      const db = getDb();
      const inserted = await db
        .insert(schema.abuseReports)
        .values({
          projectId: parsed.data.projectId,
          reporterEmail: parsed.data.reporterEmail ?? null,
          reason: parsed.data.reason,
          status: "open",
        })
        .returning({ id: schema.abuseReports.id });

      return NextResponse.json(
        {
          status: "received",
          reportId: inserted[0]?.id ?? null,
          requestId,
        },
        { status: 201 }
      );
    } catch {
      return NextResponse.json(
        {
          error: {
            code: "REPORT_SAVE_FAILED",
            message: "Gagal menyimpan laporan penyalahgunaan.",
            requestId,
          },
        },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    {
      status: "received",
      reportId: randomUUID(),
      requestId,
    },
    { status: 201 }
  );
}

import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";

const restoreSchema = z.object({
  versionNumber: z.number().int().min(0),
});

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Restore versi snapshot lama sebagai versi aktif BARU tanpa menghapus histori versi sesudahnya (AC-03).
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = randomUUID();
  const { id: projectId } = await context.params;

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

  const parsed = restoreSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_VERSION",
          message: "versionNumber wajib berupa integer >= 0.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  if (process.env.DATABASE_URL && UUID_REGEX.test(projectId)) {
    try {
      const db = getDb();
      const targetRows = await db
        .select()
        .from(schema.projectVersions)
        .where(
          and(
            eq(schema.projectVersions.projectId, projectId),
            eq(schema.projectVersions.versionNumber, parsed.data.versionNumber)
          )
        )
        .limit(1);

      const target = targetRows[0];
      if (!target) {
        return NextResponse.json(
          {
            error: {
              code: "VERSION_NOT_FOUND",
              message: `Versi v${parsed.data.versionNumber} tidak ditemukan.`,
              requestId,
            },
          },
          { status: 404 }
        );
      }

      const latestRows = await db
        .select({ versionNumber: schema.projectVersions.versionNumber })
        .from(schema.projectVersions)
        .where(eq(schema.projectVersions.projectId, projectId))
        .orderBy(desc(schema.projectVersions.versionNumber))
        .limit(1);

      const nextVersionNumber = (latestRows[0]?.versionNumber ?? 0) + 1;
      const inserted = await db
        .insert(schema.projectVersions)
        .values({
          projectId,
          chatId: target.chatId,
          versionNumber: nextVersionNumber,
          filesSnapshotKey: target.filesSnapshotKey,
          diffSummary: `Restore dari v${parsed.data.versionNumber}`,
        })
        .returning({
          id: schema.projectVersions.id,
          versionNumber: schema.projectVersions.versionNumber,
          diffSummary: schema.projectVersions.diffSummary,
        });

      return NextResponse.json(
        {
          projectId,
          restoredFrom: parsed.data.versionNumber,
          activeVersion: inserted[0],
          requestId,
        },
        { status: 200 }
      );
    } catch {
      return NextResponse.json(
        {
          error: {
            code: "RESTORE_FAILED",
            message: "Gagal memulihkan versi snapshot.",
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
      restoredFrom: parsed.data.versionNumber,
      activeVersion: {
        id: randomUUID(),
        versionNumber: parsed.data.versionNumber + 1,
        diffSummary: `Restore dari v${parsed.data.versionNumber} (preview mode)`,
      },
      requestId,
    },
    { status: 200 }
  );
}

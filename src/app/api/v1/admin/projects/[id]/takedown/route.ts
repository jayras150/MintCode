import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { adminNotFoundResponse, requireAdminOrNull } from "@/lib/admin-guard";

const takedownSchema = z.object({
  isTakenDown: z.boolean(),
  reason: z.string().trim().min(3).max(500),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdminOrNull();
  if (!admin) return adminNotFoundResponse();

  const requestId = randomUUID();
  const { id: projectId } = await context.params;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Body tidak valid.", requestId } },
      { status: 400 }
    );
  }

  const parsed = takedownSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "isTakenDown (boolean) dan reason wajib diisi.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const db = getDb();
  await db.transaction(async (tx) => {
    await tx
      .update(schema.projects)
      .set({
        isTakenDown: parsed.data.isTakenDown,
        visibility: parsed.data.isTakenDown ? "private" : undefined,
        updatedAt: new Date(),
      })
      .where(eq(schema.projects.id, projectId));

    await tx.insert(schema.auditLogs).values({
      actorId: admin.id,
      action: parsed.data.isTakenDown ? "project.takedown" : "project.restore",
      targetType: "project",
      targetId: projectId,
      metadataJson: {
        reason: parsed.data.reason,
        requestId,
      },
    });
  });

  return NextResponse.json(
    {
      projectId,
      isTakenDown: parsed.data.isTakenDown,
      requestId,
    },
    { status: 200 }
  );
}

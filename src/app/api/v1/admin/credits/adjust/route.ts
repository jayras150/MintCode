import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { adminNotFoundResponse, requireAdminOrNull } from "@/lib/admin-guard";

const adjustCreditSchema = z.object({
  userId: z.string().uuid(),
  amount: z.number().finite().refine((v) => v !== 0, "Nominal tidak boleh 0."),
  reason: z.string().trim().min(3).max(500),
});

export async function POST(request: NextRequest) {
  const admin = await requireAdminOrNull();
  if (!admin) return adminNotFoundResponse();

  const requestId = randomUUID();
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Body tidak valid.", requestId } },
      { status: 400 }
    );
  }

  const parsed = adjustCreditSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "userId (UUID), amount (!= 0), dan reason wajib diisi.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const db = getDb();
  await db.transaction(async (tx) => {
    await tx.insert(schema.creditLedger).values({
      ownerType: "user",
      ownerId: parsed.data.userId,
      entryType: "admin_adjustment",
      amount: parsed.data.amount.toFixed(6),
    });

    await tx.insert(schema.auditLogs).values({
      actorId: admin.id,
      action: "credit.adjust",
      targetType: "user",
      targetId: parsed.data.userId,
      metadataJson: {
        amount: parsed.data.amount,
        reason: parsed.data.reason,
        requestId,
      },
    });
  });

  return NextResponse.json(
    {
      status: "adjusted",
      userId: parsed.data.userId,
      amount: parsed.data.amount,
      requestId,
    },
    { status: 200 }
  );
}

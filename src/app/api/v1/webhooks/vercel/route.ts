import { NextRequest, NextResponse } from "next/server";
import { createHmac, randomUUID, timingSafeEqual } from "crypto";
import { getDb, schema } from "@/db";

interface VercelWebhookPayload {
  id?: string;
  type?: string;
  createdAt?: number;
  payload?: Record<string, unknown>;
}

function verifyVercelSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string
): boolean {
  if (!signatureHeader) return false;
  const expected = createHmac("sha1", secret).update(rawBody).digest("hex");
  const sigBuf = Buffer.from(signatureHeader, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length) return false;
  return timingSafeEqual(sigBuf, expBuf);
}

/**
 * [OPSIONAL — KHUSUS VERCEL PRO]
 * Webhook Callback URL untuk event deployment Vercel (idempotent via `webhook_events`).
 * Untuk Vercel Hobby/Free (tanpa webhook), gunakan endpoint polling:
 *   GET /api/v1/projects/:id/deployments/:deploymentId/status
 */
export async function POST(request: NextRequest) {
  const requestId = randomUUID();
  const webhookSecret = process.env.VERCEL_WEBHOOK_SECRET;

  if (!webhookSecret) {
    return NextResponse.json(
      {
        error: {
          code: "VERCEL_WEBHOOK_NOT_CONFIGURED",
          message: "VERCEL_WEBHOOK_SECRET belum dikonfigurasi di server.",
          requestId,
        },
      },
      { status: 500 }
    );
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-vercel-signature");

  if (!verifyVercelSignature(rawBody, signature, webhookSecret)) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_WEBHOOK_SIGNATURE",
          message: "Signature x-vercel-signature tidak valid.",
          requestId,
        },
      },
      { status: 401 }
    );
  }

  let parsed: VercelWebhookPayload;
  try {
    parsed = JSON.parse(rawBody) as VercelWebhookPayload;
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_JSON_PAYLOAD",
          message: "Body webhook Vercel bukan JSON yang valid.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const idempotencyKey =
    typeof parsed.id === "string" && parsed.id.trim().length > 0
      ? parsed.id.trim()
      : `${parsed.type ?? "unknown"}:${parsed.createdAt ?? Date.now()}`;

  // Jika DATABASE_URL sudah tersedia, simpan secara idempotent ke `webhook_events`
  if (process.env.DATABASE_URL) {
    try {
      const db = getDb();
      const inserted = await db
        .insert(schema.webhookEvents)
        .values({
          provider: "vercel",
          idempotencyKey,
          payloadJson: parsed as Record<string, unknown>,
          status: "processed",
          processedAt: new Date(),
        })
        .onConflictDoNothing({
          target: [
            schema.webhookEvents.provider,
            schema.webhookEvents.idempotencyKey,
          ],
        })
        .returning({ id: schema.webhookEvents.id });

      if (inserted.length === 0) {
        return NextResponse.json(
          {
            status: "duplicate_ignored",
            idempotencyKey,
            requestId,
          },
          { status: 200 }
        );
      }
    } catch {
      return NextResponse.json(
        {
          error: {
            code: "WEBHOOK_PERSISTENCE_FAILED",
            message: "Gagal menyimpan event webhook Vercel ke database.",
            requestId,
          },
        },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    {
      status: "ok",
      eventType: parsed.type ?? "unknown",
      idempotencyKey,
      requestId,
    },
    { status: 200 }
  );
}

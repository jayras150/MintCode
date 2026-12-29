import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import {
  convertIdrToCredits,
  verifyXenditCallbackToken,
  type XenditInvoicePayload,
} from "@/lib/xendit";

/**
 * Webhook Xendit idempotent (AC-07).
 * - Wajib verifikasi header `x-callback-token` secara timing-safe.
 * - Deduplikasi melalui tabel `webhook_events` (`UNIQUE(provider, idempotency_key)`).
 * - Kredit & status pembayaran diperbarui dalam satu transaksi PostgreSQL atomik
 *   agar kredit tidak pernah bertambah dua kali saat Xendit mengirim ulang webhook.
 */
export async function POST(request: NextRequest) {
  const requestId = randomUUID();
  const expectedToken = process.env.XENDIT_CALLBACK_TOKEN;

  if (!expectedToken) {
    return NextResponse.json(
      {
        error: {
          code: "XENDIT_WEBHOOK_NOT_CONFIGURED",
          message: "XENDIT_CALLBACK_TOKEN belum dikonfigurasi di server.",
          requestId,
        },
      },
      { status: 500 }
    );
  }

  const receivedToken = request.headers.get("x-callback-token");
  if (!verifyXenditCallbackToken(receivedToken, expectedToken)) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_CALLBACK_TOKEN",
          message: "Header x-callback-token tidak valid.",
          requestId,
        },
      },
      { status: 401 }
    );
  }

  let payload: XenditInvoicePayload;
  try {
    payload = (await request.json()) as XenditInvoicePayload;
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_JSON",
          message: "Body webhook Xendit bukan JSON yang valid.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const invoiceId = payload.id?.trim();
  const rawStatus = payload.status?.toUpperCase() ?? "UNKNOWN";
  if (!invoiceId) {
    return NextResponse.json(
      {
        error: {
          code: "MISSING_INVOICE_ID",
          message: "Field id (xendit_invoice_id) wajib ada pada webhook Xendit.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const idempotencyKey = `${invoiceId}:${rawStatus}`;

  if (!process.env.DATABASE_URL) {
    return NextResponse.json(
      {
        error: {
          code: "DATABASE_NOT_CONFIGURED",
          message: "DATABASE_URL belum dikonfigurasi.",
          requestId,
        },
      },
      { status: 503 }
    );
  }

  try {
    const db = getDb();
    const outcome = await db.transaction(async (tx) => {
      // 1. Kunci idempotency via UNIQUE(provider, idempotency_key)
      const insertedEvent = await tx
        .insert(schema.webhookEvents)
        .values({
          provider: "xendit",
          idempotencyKey,
          payloadJson: payload as Record<string, unknown>,
          status: "received",
        })
        .onConflictDoNothing({
          target: [
            schema.webhookEvents.provider,
            schema.webhookEvents.idempotencyKey,
          ],
        })
        .returning({ id: schema.webhookEvents.id });

      if (insertedEvent.length === 0) {
        return { duplicate: true as const };
      }

      const eventId = insertedEvent[0]!.id;

      // 2. Cari transaksi terkait
      const txRows = await tx
        .select()
        .from(schema.paymentTransactions)
        .where(eq(schema.paymentTransactions.xenditInvoiceId, invoiceId))
        .limit(1);

      const paymentTx = txRows[0];
      if (!paymentTx) {
        await tx
          .update(schema.webhookEvents)
          .set({ status: "ignored", processedAt: new Date() })
          .where(eq(schema.webhookEvents.id, eventId));
        return { duplicate: false as const, ignored: true as const };
      }

      if (rawStatus === "PAID" || rawStatus === "SETTLED") {
        // Cegah double credit jika transaksi sudah pernah PAID oleh event lain (mis. SETTLED setelah PAID)
        if (paymentTx.status !== "PAID") {
          const paidAt = payload.paid_at ? new Date(payload.paid_at) : new Date();
          await tx
            .update(schema.paymentTransactions)
            .set({
              status: "PAID",
              paymentMethod:
                payload.payment_channel ?? payload.payment_method ?? null,
              paidAt,
            })
            .where(eq(schema.paymentTransactions.id, paymentTx.id));

          // Tambahkan saldo kredit (purchased berlaku 12 bulan)
          const expiresAt = new Date(paidAt);
          expiresAt.setMonth(expiresAt.getMonth() + 12);

          await tx.insert(schema.creditLedger).values({
            ownerType: "user",
            ownerId: paymentTx.userId,
            entryType: "purchased",
            amount: convertIdrToCredits(paymentTx.amountIdr),
            expiresAt,
          });
        }
      } else if (rawStatus === "EXPIRED") {
        await tx
          .update(schema.paymentTransactions)
          .set({ status: "EXPIRED" })
          .where(eq(schema.paymentTransactions.id, paymentTx.id));
      } else if (rawStatus === "FAILED") {
        await tx
          .update(schema.paymentTransactions)
          .set({ status: "FAILED" })
          .where(eq(schema.paymentTransactions.id, paymentTx.id));
      }

      await tx
        .update(schema.webhookEvents)
        .set({ status: "processed", processedAt: new Date() })
        .where(eq(schema.webhookEvents.id, eventId));

      return { duplicate: false as const, ignored: false as const };
    });

    if (outcome.duplicate) {
      return NextResponse.json(
        {
          status: "duplicate_ignored",
          invoiceId,
          idempotencyKey,
          requestId,
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        status: outcome.ignored ? "ignored" : "processed",
        invoiceId,
        idempotencyKey,
        requestId,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "XENDIT_WEBHOOK_ERROR",
          message: "Gagal memproses webhook pembayaran Xendit.",
          requestId,
        },
      },
      { status: 500 }
    );
  }
}

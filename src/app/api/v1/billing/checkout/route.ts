import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getCurrentAppUser } from "@/lib/auth";
import { createXenditInvoice } from "@/lib/xendit";

const checkoutSchema = z.object({
  productType: z.enum(["pro_monthly", "team_monthly", "topup"]),
  amountIdr: z.number().int().min(50000).max(50_000_000).optional(),
});

const DEFAULT_AMOUNTS_IDR: Record<"pro_monthly" | "team_monthly" | "topup", number> = {
  pro_monthly: 199000,
  team_monthly: 349000,
  topup: 50000,
};

export async function POST(request: NextRequest) {
  const requestId = randomUUID();
  const user = await getCurrentAppUser();

  if (!user) {
    return NextResponse.json(
      {
        error: {
          code: "UNAUTHORIZED",
          message: "Silakan login terlebih dahulu sebelum membuat invoice pembayaran.",
          requestId,
        },
      },
      { status: 401 }
    );
  }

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

  const parsed = checkoutSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "productType tidak valid atau nominal top-up kurang dari Rp 50.000.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const amountIdr =
    parsed.data.productType === "topup"
      ? (parsed.data.amountIdr ?? DEFAULT_AMOUNTS_IDR.topup)
      : DEFAULT_AMOUNTS_IDR[parsed.data.productType];

  const externalId = `mintcode-${parsed.data.productType}-${user.id.slice(0, 8)}-${Date.now()}`;
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? request.nextUrl.origin).replace(
    /\/$/,
    ""
  );

  const labelMap = {
    pro_monthly: "Langganan MintCode Pro (Bulanan)",
    team_monthly: "Langganan MintCode Team (Bulanan)",
    topup: `Top-Up Kredit MintCode (Rp ${amountIdr.toLocaleString("id-ID")})`,
  } as const;

  try {
    const invoice = await createXenditInvoice({
      externalId,
      amountIdr,
      payerEmail: user.email,
      description: labelMap[parsed.data.productType],
      successRedirectUrl: `${appUrl}/pricing?payment=success&external_id=${encodeURIComponent(externalId)}`,
      failureRedirectUrl: `${appUrl}/pricing?payment=failed&external_id=${encodeURIComponent(externalId)}`,
    });

    const db = getDb();
    await db.insert(schema.paymentTransactions).values({
      userId: user.id,
      xenditInvoiceId: invoice.invoiceId,
      externalId: invoice.externalId,
      amountIdr: invoice.amountIdr,
      status: "PENDING",
    });

    return NextResponse.json(
      {
        invoiceId: invoice.invoiceId,
        invoiceUrl: invoice.invoiceUrl,
        externalId: invoice.externalId,
        amountIdr: invoice.amountIdr,
        status: invoice.status,
        requestId,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error: {
          code: "XENDIT_INVOICE_FAILED",
          message:
            err instanceof Error
              ? err.message
              : "Gagal membuat invoice pembayaran Xendit.",
          requestId,
        },
      },
      { status: 502 }
    );
  }
}

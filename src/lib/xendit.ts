import { timingSafeEqual } from "crypto";

export const XENDIT_API_BASE = "https://api.xendit.co";

export type XenditWebhookStatus = "PAID" | "SETTLED" | "EXPIRED" | "FAILED";

export interface XenditInvoicePayload {
  id?: string;
  external_id?: string;
  status?: XenditWebhookStatus | string;
  amount?: number;
  paid_amount?: number;
  payment_method?: string;
  payment_channel?: string;
  paid_at?: string;
  payer_email?: string;
}

export interface CreateXenditInvoiceInput {
  externalId: string;
  amountIdr: number;
  payerEmail: string;
  description: string;
  successRedirectUrl: string;
  failureRedirectUrl: string;
}

export interface CreateXenditInvoiceResult {
  invoiceId: string;
  invoiceUrl: string;
  externalId: string;
  amountIdr: number;
  status: string;
}

/**
 * Verifikasi header `x-callback-token` dari webhook Xendit secara timing-safe.
 */
export function verifyXenditCallbackToken(
  receivedToken: string | null,
  expectedToken: string
): boolean {
  if (!receivedToken || !expectedToken) return false;
  const bufA = Buffer.from(receivedToken, "utf8");
  const bufB = Buffer.from(expectedToken, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Membuat invoice pembayaran IDR melalui Xendit Invoices API v2.
 * Mendukung QRIS, Virtual Account, e-Wallet, dan Kartu.
 */
export async function createXenditInvoice(
  input: CreateXenditInvoiceInput
): Promise<CreateXenditInvoiceResult> {
  const secretKey = process.env.XENDIT_SECRET_KEY;
  if (!secretKey) {
    throw new Error("XENDIT_SECRET_KEY belum dikonfigurasi di server.");
  }

  const authHeader = Buffer.from(`${secretKey}:`).toString("base64");
  const res = await fetch(`${XENDIT_API_BASE}/v2/invoices`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${authHeader}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      external_id: input.externalId,
      amount: input.amountIdr,
      currency: "IDR",
      payer_email: input.payerEmail,
      description: input.description,
      success_redirect_url: input.successRedirectUrl,
      failure_redirect_url: input.failureRedirectUrl,
      invoice_duration: 86400, // 24 jam
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `Gagal membuat invoice Xendit (HTTP ${res.status}): ${errText.slice(0, 200)}`
    );
  }

  const data = (await res.json()) as {
    id: string;
    invoice_url: string;
    external_id: string;
    amount: number;
    status: string;
  };

  return {
    invoiceId: data.id,
    invoiceUrl: data.invoice_url,
    externalId: data.external_id,
    amountIdr: data.amount,
    status: data.status,
  };
}

/**
 * Konversi nilai transaksi IDR ke jumlah kredit platform.
 * Default awal: Rp 1.000 = 10 kredit (bisa disesuaikan di konfigurasi admin Fase 3).
 */
export function convertIdrToCredits(amountIdr: number): string {
  const credits = Math.max(0, (amountIdr / 1000) * 10);
  return credits.toFixed(6);
}

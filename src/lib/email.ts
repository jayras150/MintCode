const RESEND_API_URL = "https://api.resend.com/emails";

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export interface SendEmailResult {
  sent: boolean;
  id?: string;
  reason?: string;
}

/**
 * Mengirim email transaksional via Resend REST API (tanpa dependensi eksternal).
 * Digunakan untuk notifikasi Xendit PAID/EXPIRED, peringatan kredit < 15%,
 * perubahan keamanan akun, dan pemberitahuan takedown proyek.
 */
export async function sendTransactionalEmail(
  input: SendEmailInput
): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;

  if (!apiKey || !from) {
    return {
      sent: false,
      reason: "RESEND_API_KEY atau RESEND_FROM_EMAIL belum dikonfigurasi.",
    };
  }

  try {
    const res = await fetch(RESEND_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
    });

    if (!res.ok) {
      return {
        sent: false,
        reason: `Resend HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as { id?: string };
    return { sent: true, id: data.id };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "Gagal mengirim email.",
    };
  }
}

export function buildPaymentStatusEmail(params: {
  to: string;
  status: "PAID" | "EXPIRED";
  amountIdr: number;
  externalId: string;
}): SendEmailInput {
  const formatted = `Rp ${params.amountIdr.toLocaleString("id-ID")}`;
  const isPaid = params.status === "PAID";
  return {
    to: params.to,
    subject: isPaid
      ? `Pembayaran Diterima — ${formatted}`
      : `Invoice Kedaluwarsa — ${params.externalId}`,
    html: `<div style="font-family:system-ui,sans-serif;line-height:1.6;color:#0f172a">
      <h2>${isPaid ? "Pembayaran Xendit Berhasil" : "Invoice Xendit Kedaluwarsa"}</h2>
      <p>ID Referensi: <strong>${params.externalId}</strong></p>
      <p>Nominal: <strong>${formatted}</strong></p>
      <p>${
        isPaid
          ? "Saldo kredit MintCode Anda telah diperbarui dan siap digunakan."
          : "Invoice ini telah melewati batas waktu pembayaran. Silakan buat invoice baru bila diperlukan."
      }</p>
    </div>`,
  };
}

export function buildLowCreditEmail(params: {
  to: string;
  remainingPercent: number;
}): SendEmailInput {
  return {
    to: params.to,
    subject: "Peringatan Saldo Kredit MintCode Rendah",
    html: `<div style="font-family:system-ui,sans-serif;line-height:1.6;color:#0f172a">
      <h2>Saldo Kredit Tersisa ${Math.max(0, Math.round(params.remainingPercent))}%</h2>
      <p>Saldo kredit Anda sudah berada di bawah 15%. Lakukan top-up melalui Xendit agar sesi generasi aplikasi tidak terhenti.</p>
    </div>`,
  };
}

export function buildTakedownNoticeEmail(params: {
  to: string;
  projectName: string;
  reason: string;
}): SendEmailInput {
  return {
    to: params.to,
    subject: `Pemberitahuan Takedown Proyek: ${params.projectName}`,
    html: `<div style="font-family:system-ui,sans-serif;line-height:1.6;color:#0f172a">
      <h2>Proyek Anda Dinonaktifkan Sementara</h2>
      <p>Proyek <strong>${params.projectName}</strong> telah di-takedown oleh tim moderasi platform.</p>
      <p>Alasan: ${params.reason}</p>
    </div>`,
  };
}

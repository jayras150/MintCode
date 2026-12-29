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
 * Sends transactional emails via the Resend REST API (zero extra dependencies).
 * Used for payment PAID/EXPIRED notifications, low-credit warnings (< 15%),
 * account security updates, and project takedown notices.
 */
export async function sendTransactionalEmail(
  input: SendEmailInput
): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;

  if (!apiKey || !from) {
    return {
      sent: false,
      reason: "RESEND_API_KEY or RESEND_FROM_EMAIL is not configured.",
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
      reason: err instanceof Error ? err.message : "Failed to send email.",
    };
  }
}

export function buildPaymentStatusEmail(params: {
  to: string;
  status: "PAID" | "EXPIRED";
  amountIdr: number;
  externalId: string;
}): SendEmailInput {
  const formatted = `IDR ${params.amountIdr.toLocaleString("en-US")}`;
  const isPaid = params.status === "PAID";
  return {
    to: params.to,
    subject: isPaid
      ? `Payment Received — ${formatted}`
      : `Invoice Expired — ${params.externalId}`,
    html: `<div style="font-family:system-ui,sans-serif;line-height:1.6;color:#0f172a">
      <h2>${isPaid ? "Payment Successful" : "Invoice Expired"}</h2>
      <p>Reference ID: <strong>${params.externalId}</strong></p>
      <p>Amount: <strong>${formatted}</strong></p>
      <p>${
        isPaid
          ? "Your MintCode credit balance has been updated and is ready to use."
          : "This invoice has passed its payment deadline. Please generate a new invoice if needed."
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
    subject: "Low MintCode Credit Balance Alert",
    html: `<div style="font-family:system-ui,sans-serif;line-height:1.6;color:#0f172a">
      <h2>Credit Balance Remaining: ${Math.max(0, Math.round(params.remainingPercent))}%</h2>
      <p>Your credit balance has dropped below 15%. Top up your account to avoid interruptions during app generation.</p>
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
    subject: `Project Takedown Notice: ${params.projectName}`,
    html: `<div style="font-family:system-ui,sans-serif;line-height:1.6;color:#0f172a">
      <h2>Your Project Has Been Temporarily Disabled</h2>
      <p>Project <strong>${params.projectName}</strong> was taken down by our moderation team.</p>
      <p>Reason: ${params.reason}</p>
    </div>`,
  };
}

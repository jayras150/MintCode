import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getCurrentAppUser } from "@/lib/auth";
import {
  generateOtpCode,
  hashOtpCode,
  hashPhoneNumber,
  normalizePhoneNumber,
  verifyTurnstileToken,
} from "@/lib/otp";
import { checkRateLimit, extractClientIp } from "@/lib/rate-limit";

const requestOtpSchema = z.object({
  phone: z.string().min(8).max(20),
  channel: z.enum(["sms", "whatsapp"]).default("whatsapp"),
  turnstileToken: z.string().optional(),
});

export async function POST(request: NextRequest) {
  const requestId = randomUUID();
  const user = await getCurrentAppUser();

  if (!user) {
    return NextResponse.json(
      {
        error: {
          code: "UNAUTHORIZED",
          message: "Silakan login terlebih dahulu untuk verifikasi nomor HP.",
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

  const parsed = requestOtpSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Nomor HP dan channel OTP tidak valid.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const remoteIp = extractClientIp(request.headers);
  const ipLimit = await checkRateLimit({
    key: `otp:req:ip:${remoteIp}`,
    limit: 5,
    windowSeconds: 900,
  });
  if (!ipLimit.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: `Terlalu banyak permintaan OTP. Coba lagi dalam ${ipLimit.retryAfterSeconds} detik.`,
          requestId,
        },
      },
      {
        status: 429,
        headers: { "Retry-After": String(ipLimit.retryAfterSeconds) },
      }
    );
  }
  const turnstileOk = await verifyTurnstileToken(
    parsed.data.turnstileToken,
    remoteIp
  );
  if (!turnstileOk) {
    return NextResponse.json(
      {
        error: {
          code: "TURNSTILE_FAILED",
          message: "Verifikasi anti-bot Cloudflare Turnstile gagal.",
          requestId,
        },
      },
      { status: 403 }
    );
  }

  const normalizedPhone = normalizePhoneNumber(parsed.data.phone);
  if (!normalizedPhone) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_PHONE",
          message: "Format nomor HP tidak valid. Gunakan format 08xx atau +628xx.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const phoneHash = hashPhoneNumber(normalizedPhone);
  const db = getDb();

  // Pastikan 1 nomor HP unik hanya bisa mengklaim 1 free trial (AC-09)
  const existingPhoneUsers = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.phoneHash, phoneHash))
    .limit(1);

  if (existingPhoneUsers[0] && existingPhoneUsers[0].id !== user.id) {
    return NextResponse.json(
      {
        error: {
          code: "PHONE_ALREADY_USED",
          message:
            "Nomor HP ini sudah pernah digunakan untuk verifikasi pada akun lain.",
          requestId,
        },
      },
      { status: 409 }
    );
  }

  const otpCode = generateOtpCode();
  const codeHash = hashOtpCode(otpCode, phoneHash);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 menit

  await db.insert(schema.otpVerifications).values({
    userId: user.id,
    phoneHash,
    channel: parsed.data.channel,
    codeHash,
    expiresAt,
    attempts: 0,
  });

  // Catatan produksi: kirim `otpCode` lewat gateway SMS/WhatsApp provider Anda.
  // Nilai OTP tidak pernah dikembalikan di respons produksi.
  return NextResponse.json(
    {
      status: "sent",
      channel: parsed.data.channel,
      expiresAt: expiresAt.toISOString(),
      ...(process.env.NODE_ENV !== "production" ? { devOtpPreview: otpCode } : {}),
      requestId,
    },
    { status: 200 }
  );
}

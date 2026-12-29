import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getCurrentAppUser } from "@/lib/auth";
import {
  hashPhoneNumber,
  normalizePhoneNumber,
  verifyOtpHash,
} from "@/lib/otp";
import { checkRateLimit, extractClientIp } from "@/lib/rate-limit";

const MAX_OTP_ATTEMPTS = 5;
const FREE_TRIAL_CREDITS = "25.000000";

const verifyOtpSchema = z.object({
  phone: z.string().min(8).max(20),
  code: z.string().regex(/^\d{6}$/, "Kode OTP harus 6 digit angka."),
});

/**
 * Verifikasi OTP SMS/WhatsApp untuk mencairkan Free Trial Credit (AC-09).
 * 1 nomor HP unik (`phone_hash` UNIQUE) = 1 kali klaim trial.
 */
export async function POST(request: NextRequest) {
  const requestId = randomUUID();
  const ipLimit = await checkRateLimit({
    key: `otp:verify:ip:${extractClientIp(request.headers)}`,
    limit: 10,
    windowSeconds: 900,
  });
  if (!ipLimit.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: `Terlalu banyak percobaan OTP. Coba lagi dalam ${ipLimit.retryAfterSeconds} detik.`,
          requestId,
        },
      },
      {
        status: 429,
        headers: { "Retry-After": String(ipLimit.retryAfterSeconds) },
      }
    );
  }
  const user = await getCurrentAppUser();

  if (!user) {
    return NextResponse.json(
      {
        error: {
          code: "UNAUTHORIZED",
          message: "Silakan login terlebih dahulu.",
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

  const parsed = verifyOtpSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Nomor HP dan kode OTP 6 digit wajib valid.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const normalizedPhone = normalizePhoneNumber(parsed.data.phone);
  if (!normalizedPhone) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_PHONE",
          message: "Format nomor HP tidak valid.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const phoneHash = hashPhoneNumber(normalizedPhone);
  const db = getDb();

  const otpRows = await db
    .select()
    .from(schema.otpVerifications)
    .where(
      and(
        eq(schema.otpVerifications.userId, user.id),
        eq(schema.otpVerifications.phoneHash, phoneHash),
        isNull(schema.otpVerifications.verifiedAt)
      )
    )
    .orderBy(desc(schema.otpVerifications.createdAt))
    .limit(1);

  const otpRow = otpRows[0];
  if (!otpRow) {
    return NextResponse.json(
      {
        error: {
          code: "OTP_NOT_FOUND",
          message: "Permintaan OTP aktif tidak ditemukan. Minta kode baru.",
          requestId,
        },
      },
      { status: 404 }
    );
  }

  if (otpRow.attempts >= MAX_OTP_ATTEMPTS) {
    return NextResponse.json(
      {
        error: {
          code: "OTP_MAX_ATTEMPTS",
          message: "Terlalu banyak percobaan gagal. Minta kode OTP baru.",
          requestId,
        },
      },
      { status: 429 }
    );
  }

  if (otpRow.expiresAt.getTime() < Date.now()) {
    return NextResponse.json(
      {
        error: {
          code: "OTP_EXPIRED",
          message: "Kode OTP sudah kedaluwarsa. Minta kode baru.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const valid = verifyOtpHash(parsed.data.code, phoneHash, otpRow.codeHash);
  if (!valid) {
    await db
      .update(schema.otpVerifications)
      .set({ attempts: otpRow.attempts + 1 })
      .where(eq(schema.otpVerifications.id, otpRow.id));

    return NextResponse.json(
      {
        error: {
          code: "INVALID_OTP_CODE",
          message: "Kode OTP salah.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  try {
    const result = await db.transaction(async (tx) => {
      const now = new Date();
      await tx
        .update(schema.otpVerifications)
        .set({ verifiedAt: now })
        .where(eq(schema.otpVerifications.id, otpRow.id));

      const shouldGrantTrial = user.trialClaimedAt === null;

      await tx
        .update(schema.users)
        .set({
          phoneHash,
          phoneVerifiedAt: now,
          ...(shouldGrantTrial ? { trialClaimedAt: now } : {}),
        })
        .where(eq(schema.users.id, user.id));

      if (shouldGrantTrial) {
        const expiresAt = new Date(now);
        expiresAt.setDate(expiresAt.getDate() + 30);

        await tx.insert(schema.creditLedger).values({
          ownerType: "user",
          ownerId: user.id,
          entryType: "trial_grant",
          amount: FREE_TRIAL_CREDITS,
          expiresAt,
        });
      }

      return { trialGranted: shouldGrantTrial };
    });

    return NextResponse.json(
      {
        status: "verified",
        trialGranted: result.trialGranted,
        requestId,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "PHONE_ALREADY_USED",
          message: "Nomor HP sudah terdaftar pada akun lain.",
          requestId,
        },
      },
      { status: 409 }
    );
  }
}

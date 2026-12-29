import { createHash, randomInt, timingSafeEqual } from "crypto";

/**
 * Normalisasi nomor HP Indonesia / internasional ke format E.164 sederhana (`+628...`).
 */
export function normalizePhoneNumber(rawPhone: string): string | null {
  const digits = rawPhone.replace(/[^\d+]/g, "").trim();
  if (!digits) return null;

  let normalized = digits;
  if (normalized.startsWith("0")) {
    normalized = `+62${normalized.slice(1)}`;
  } else if (normalized.startsWith("62")) {
    normalized = `+${normalized}`;
  } else if (!normalized.startsWith("+")) {
    return null;
  }

  // Validasi panjang nomor E.164 (10–15 digit setelah '+')
  if (!/^\+[1-9]\d{9,14}$/.test(normalized)) {
    return null;
  }
  return normalized;
}

/**
 * Hash satu arah (SHA-256) untuk menyimpan `phone_hash` UNIQUE tanpa menyimpan nomor mentah.
 */
export function hashPhoneNumber(normalizedPhone: string): string {
  const salt = process.env.ENCRYPTION_MASTER_KEY ?? "mintcode-phone-salt";
  return createHash("sha256")
    .update(`${salt}:${normalizedPhone}`)
    .digest("hex");
}

export function generateOtpCode(): string {
  return String(randomInt(100000, 1000000));
}

export function hashOtpCode(code: string, phoneHash: string): string {
  const salt = process.env.ENCRYPTION_MASTER_KEY ?? "mintcode-otp-salt";
  return createHash("sha256")
    .update(`${salt}:${phoneHash}:${code.trim()}`)
    .digest("hex");
}

export function verifyOtpHash(
  rawCode: string,
  phoneHash: string,
  storedHash: string
): boolean {
  const candidate = hashOtpCode(rawCode, phoneHash);
  const bufA = Buffer.from(candidate, "hex");
  const bufB = Buffer.from(storedHash, "hex");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Verifikasi token Cloudflare Turnstile di sisi server.
 * Di mode development tanpa secret key, mengembalikan true agar pengujian lokal tetap jalan.
 */
export async function verifyTurnstileToken(
  token: string | undefined,
  remoteIp?: string | null
): Promise<boolean> {
  const secret = process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY;
  if (!secret) {
    return process.env.NODE_ENV !== "production";
  }
  if (!token) return false;

  try {
    const formData = new URLSearchParams({
      secret,
      response: token,
    });
    if (remoteIp) {
      formData.set("remoteip", remoteIp);
    }

    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: formData.toString(),
      }
    );
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return Boolean(data.success);
  } catch {
    return false;
  }
}

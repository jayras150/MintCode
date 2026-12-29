import disposableDomains from "disposable-email-domains";

const DISPOSABLE_DOMAIN_SET = new Set<string>(
  (disposableDomains as string[]).map((d) => d.toLowerCase())
);

const GMAIL_DOMAINS = new Set(["gmail.com", "googlemail.com"]);

/**
 * Normalisasi alamat email untuk mencegah penyalahgunaan multi-akun / klaim free trial ganda:
 * - lowercase & trim
 * - strip `+alias` pada bagian lokal
 * - hapus titik `.` pada bagian lokal khusus gmail.com / googlemail.com
 *   (contoh: na.ma+promo@gmail.com -> nama@gmail.com)
 */
export function normalizeEmail(rawEmail: string): string {
  const cleaned = rawEmail.trim().toLowerCase();
  const atIndex = cleaned.lastIndexOf("@");
  if (atIndex <= 0 || atIndex === cleaned.length - 1) {
    return cleaned;
  }

  let localPart = cleaned.slice(0, atIndex);
  let domain = cleaned.slice(atIndex + 1);

  const plusIndex = localPart.indexOf("+");
  if (plusIndex !== -1) {
    localPart = localPart.slice(0, plusIndex);
  }

  if (GMAIL_DOMAINS.has(domain)) {
    localPart = localPart.replaceAll(".", "");
    domain = "gmail.com";
  }

  return `${localPart}@${domain}`;
}

export function extractEmailDomain(rawEmail: string): string | null {
  const cleaned = rawEmail.trim().toLowerCase();
  const atIndex = cleaned.lastIndexOf("@");
  if (atIndex <= 0 || atIndex === cleaned.length - 1) {
    return null;
  }
  return cleaned.slice(atIndex + 1);
}

/**
 * Memeriksa apakah domain email termasuk layanan disposable/temp mail.
 */
export function isDisposableEmail(rawEmail: string): boolean {
  const domain = extractEmailDomain(rawEmail);
  if (!domain) return true;
  if (DISPOSABLE_DOMAIN_SET.has(domain)) return true;

  // Cek subdomain dari domain disposable (mis. sub.mailinator.com)
  const parts = domain.split(".");
  for (let i = 1; i < parts.length - 1; i++) {
    const candidate = parts.slice(i).join(".");
    if (DISPOSABLE_DOMAIN_SET.has(candidate)) {
      return true;
    }
  }
  return false;
}

export interface EmailGuardResult {
  allowed: boolean;
  normalizedEmail: string;
  reason?: "INVALID_EMAIL" | "DISPOSABLE_DOMAIN";
}

export function validateRegistrationEmail(rawEmail: string): EmailGuardResult {
  const normalized = normalizeEmail(rawEmail);
  const domain = extractEmailDomain(normalized);

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!domain || !emailPattern.test(normalized)) {
    return {
      allowed: false,
      normalizedEmail: normalized,
      reason: "INVALID_EMAIL",
    };
  }

  if (isDisposableEmail(normalized)) {
    return {
      allowed: false,
      normalizedEmail: normalized,
      reason: "DISPOSABLE_DOMAIN",
    };
  }

  return {
    allowed: true,
    normalizedEmail: normalized,
  };
}

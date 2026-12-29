/**
 * Validasi anti-SSRF untuk custom LLM endpoint (`base_url` pada tabel `llm_providers`).
 * Wajib HTTPS di produksi dan memblokir loopback, IP privat RFC1918, dan cloud metadata IP.
 */
const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata",
]);

function isPrivateOrReservedIpv4(hostname: string): boolean {
  const match = hostname.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!match) return false;
  const parts = match.slice(1).map((n) => Number.parseInt(n, 10));
  if (parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a = 0, b = 0] = parts;

  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  return false;
}

export interface SsrfCheckResult {
  valid: boolean;
  reason?: string;
}

export function validateProviderBaseUrl(
  rawUrl: string,
  options?: { allowHttpInDev?: boolean }
): SsrfCheckResult {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { valid: false, reason: "Format base_url tidak valid." };
  }

  const isProd = process.env.NODE_ENV === "production";
  const allowHttp = !isProd && (options?.allowHttpInDev ?? false);

  if (parsed.protocol !== "https:" && !(allowHttp && parsed.protocol === "http:")) {
    return {
      valid: false,
      reason: "Custom LLM base_url wajib menggunakan HTTPS.",
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (BLOCKED_HOSTNAMES.has(host)) {
    return {
      valid: false,
      reason: "Hostname internal/localhost tidak diizinkan (anti-SSRF).",
    };
  }

  // Blokir IPv6 loopback / private
  if (
    host === "::1" ||
    host === "[::1]" ||
    host.startsWith("fc") ||
    host.startsWith("fd") ||
    host.startsWith("fe80") ||
    host.startsWith("[fc") ||
    host.startsWith("[fd") ||
    host.startsWith("[fe80")
  ) {
    return {
      valid: false,
      reason: "Alamat IPv6 privat/loopback tidak diizinkan (anti-SSRF).",
    };
  }

  if (isPrivateOrReservedIpv4(host)) {
    return {
      valid: false,
      reason: "Alamat IPv4 privat/metadata cloud tidak diizinkan (anti-SSRF).",
    };
  }

  return { valid: true };
}

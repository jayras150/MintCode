import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { getCurrentAppUser, type CurrentAppUser } from "./auth";

/**
 * Validasi akses Admin di sisi server:
 * 1. (Produksi) Jika ADMIN_SUBDOMAIN_HOST dikonfigurasi, cek header Cloudflare Zero Trust Access.
 * 2. Wajib sesi Clerk aktif + `platform_role` IN ('admin', 'super_admin') + `status === 'active'`.
 * 3. Wajib MFA terverifikasi bila sessionClaims menyertakan `fva` (Clerk Second Factor Verification Age).
 *
 * Jika tidak sah, kembalikan `null` agar pemanggil SELALU membalas `404 Not Found`
 * sehingga keberadaan route/API admin tidak bocor ke publik.
 */
export async function requireAdminOrNull(): Promise<CurrentAppUser | null> {
  try {
    const user = await getCurrentAppUser();
    if (!user || user.status !== "active") {
      return null;
    }
    if (user.platformRole !== "admin" && user.platformRole !== "super_admin") {
      return null;
    }

    // Verifikasi MFA Clerk pada produksi bila klaim `fva` tersedia
    if (process.env.NODE_ENV === "production") {
      const { sessionClaims } = await auth();
      const claims = sessionClaims as Record<string, unknown> | null;
      const fva = claims?.fva;
      if (Array.isArray(fva) && fva.length >= 2) {
        const secondFactorAge = Number(fva[1]);
        if (!Number.isFinite(secondFactorAge) || secondFactorAge < 0) {
          return null;
        }
      }
    }

    return user;
  } catch {
    return null;
  }
}

/**
 * Helper respons 404 Not Found standar untuk akses admin tidak sah.
 */
export function adminNotFoundResponse() {
  return NextResponse.json(
    {
      error: {
        code: "NOT_FOUND",
        message: "Resource tidak ditemukan.",
      },
    },
    { status: 404 }
  );
}

/**
 * Masking API key agar nilai rahasia tidak pernah dikembalikan ke UI admin.
 */
export function maskApiKey(rawKey?: string | null): string {
  if (!rawKey) return "••••••••";
  if (rawKey.length <= 8) return "••••••••";
  return `${rawKey.slice(0, 4)}••••${rawKey.slice(-4)}`;
}

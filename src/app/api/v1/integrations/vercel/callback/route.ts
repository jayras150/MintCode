import { NextRequest, NextResponse } from "next/server";
import { randomUUID, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

interface VercelTokenResponse {
  access_token: string;
  token_type?: string;
  user_id?: string;
  team_id?: string | null;
  installation_id?: string;
}

const STATE_COOKIE_NAME = "mintcode_vercel_oauth_state";

function safeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * OAuth Callback URL untuk Deploy to Vercel (1-Klik).
 * Daftarkan URL ini di dashboard integrasi Vercel:
 *   - Lokal:    http://localhost:3000/api/v1/integrations/vercel/callback
 *   - Produksi: https://<domain-anda>/api/v1/integrations/vercel/callback
 */
export async function GET(request: NextRequest) {
  const requestId = randomUUID();
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const oauthError = searchParams.get("error");
  const configurationId = searchParams.get("configurationId");

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? request.nextUrl.origin;

  if (oauthError) {
    const redirectUrl = new URL("/chat/demo", appUrl);
    redirectUrl.searchParams.set("vercel_status", "denied");
    redirectUrl.searchParams.set("request_id", requestId);
    return NextResponse.redirect(redirectUrl);
  }

  if (!code || !state) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_CALLBACK_PARAMS",
          message: "Parameter code atau state tidak ditemukan pada callback Vercel.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(STATE_COOKIE_NAME)?.value;
  if (!expectedState || !safeCompareStrings(state, expectedState)) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_OAUTH_STATE",
          message: "Validasi CSRF state OAuth Vercel gagal.",
          requestId,
        },
      },
      { status: 403 }
    );
  }

  const clientId = process.env.VERCEL_OAUTH_CLIENT_ID;
  const clientSecret = process.env.VERCEL_OAUTH_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.json(
      {
        error: {
          code: "VERCEL_OAUTH_NOT_CONFIGURED",
          message:
            "VERCEL_OAUTH_CLIENT_ID atau VERCEL_OAUTH_CLIENT_SECRET belum dikonfigurasi di server.",
          requestId,
        },
      },
      { status: 500 }
    );
  }

  const redirectUri = `${appUrl.replace(/\/$/, "")}/api/v1/integrations/vercel/callback`;

  try {
    const tokenRes = await fetch("https://api.vercel.com/v2/oauth/access_token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirectUri,
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.json(
        {
          error: {
            code: "VERCEL_TOKEN_EXCHANGE_FAILED",
            message: "Gagal menukarkan authorization code ke access token Vercel.",
            requestId,
          },
        },
        { status: 502 }
      );
    }

    const tokenData = (await tokenRes.json()) as VercelTokenResponse;
    if (!tokenData.access_token) {
      return NextResponse.json(
        {
          error: {
            code: "VERCEL_TOKEN_MISSING",
            message: "Respons OAuth Vercel tidak menyertakan access_token.",
            requestId,
          },
        },
        { status: 502 }
      );
    }

    // Pada Fase 3 (setelah auth Clerk + proyek aktif tersambung):
    // simpan encryptSecret(tokenData.access_token) ke tabel `integrations`
    // dengan provider = "vercel", configJson = { teamId, userId, configurationId }.
    const redirectUrl = new URL("/chat/demo", appUrl);
    redirectUrl.searchParams.set("vercel_status", "connected");
    if (configurationId) {
      redirectUrl.searchParams.set("configuration_id", configurationId);
    }
    redirectUrl.searchParams.set("request_id", requestId);

    const response = NextResponse.redirect(redirectUrl);
    response.cookies.delete(STATE_COOKIE_NAME);
    return response;
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "VERCEL_CALLBACK_ERROR",
          message: "Terjadi kesalahan saat memproses callback OAuth Vercel.",
          requestId,
        },
      },
      { status: 500 }
    );
  }
}

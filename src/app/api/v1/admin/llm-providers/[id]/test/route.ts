import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { adminNotFoundResponse, requireAdminOrNull } from "@/lib/admin-guard";
import { decryptSecret } from "@/lib/crypto";
import { validateProviderBaseUrl } from "@/lib/ssrf-guard";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdminOrNull();
  if (!admin) return adminNotFoundResponse();

  const requestId = randomUUID();
  const { id } = await context.params;
  const db = getDb();

  const rows = await db
    .select()
    .from(schema.llmProviders)
    .where(eq(schema.llmProviders.id, id))
    .limit(1);

  const row = rows[0];
  if (!row) return adminNotFoundResponse();

  const ssrf = validateProviderBaseUrl(row.baseUrl);
  if (!ssrf.valid) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "INVALID_BASE_URL",
          message: ssrf.reason ?? "Base URL ditolak oleh validator anti-SSRF.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  let apiKey: string;
  try {
    apiKey = decryptSecret(row.encryptedApiKey);
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "KEY_DECRYPT_FAILED",
          message: "Gagal mendekripsi API key provider.",
          requestId,
        },
      },
      { status: 500 }
    );
  }

  const startedAt = Date.now();
  try {
    const cleanBase = row.baseUrl.replace(/\/$/, "");
    const testUrl =
      row.protocol === "openai_compatible"
        ? `${cleanBase}/models`
        : cleanBase;

    const headers: Record<string, string> = {
      ...(row.extraHeadersJson ?? {}),
    };
    if (row.protocol === "anthropic_compatible") {
      headers["x-api-key"] = apiKey;
    } else if (row.protocol === "openai_compatible") {
      headers["Authorization"] = `Bearer ${apiKey}`;
    }

    const res = await fetch(testUrl, {
      method: "GET",
      headers,
      signal: AbortSignal.timeout(8000),
    });

    const latencyMs = Date.now() - startedAt;
    return NextResponse.json(
      {
        ok: res.status < 500 && res.status !== 401 && res.status !== 403,
        httpStatus: res.status,
        latencyMs,
        requestId,
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        latencyMs: Date.now() - startedAt,
        error: {
          code: "CONNECTION_FAILED",
          message:
            err instanceof Error
              ? err.message
              : "Gagal terhubung ke endpoint provider.",
          requestId,
        },
      },
      { status: 200 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { asc } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import {
  adminNotFoundResponse,
  maskApiKey,
  requireAdminOrNull,
} from "@/lib/admin-guard";
import { encryptSecret } from "@/lib/crypto";
import { validateProviderBaseUrl } from "@/lib/ssrf-guard";

const createProviderSchema = z.object({
  name: z.string().trim().min(2).max(80),
  publicSlug: z.string().trim().min(2).max(60).regex(/^[a-z0-9-]+$/),
  displayName: z.string().trim().min(2).max(80),
  publicDescription: z.string().max(240).optional(),
  protocol: z.enum([
    "openai_compatible",
    "anthropic_compatible",
    "gemini_native",
  ]),
  baseUrl: z.string().url().max(300),
  apiKey: z.string().min(4).max(500),
  modelId: z.string().trim().min(1).max(160),
  tierAlias: z.enum(["mini", "pro", "max", "max-fast"]),
  allowedPlans: z.array(z.enum(["free", "pro", "team"])).min(1),
  rateIn: z.string().default("0"),
  rateOut: z.string().default("0"),
  rateCache: z.string().default("0"),
  priority: z.number().int().min(1).max(1000).default(100),
  isActive: z.boolean().default(true),
});

export async function GET() {
  const admin = await requireAdminOrNull();
  if (!admin) return adminNotFoundResponse();

  const db = getDb();
  const rows = await db
    .select()
    .from(schema.llmProviders)
    .orderBy(asc(schema.llmProviders.tierAlias), asc(schema.llmProviders.priority));

  // Sembunyikan encryptedApiKey mentah — kirim versi masked saja ke UI admin
  const safeRows = rows.map((row) => ({
    id: row.id,
    name: row.name,
    publicSlug: row.publicSlug,
    displayName: row.displayName,
    publicDescription: row.publicDescription,
    protocol: row.protocol,
    baseUrl: row.baseUrl,
    maskedApiKey: maskApiKey(null),
    modelId: row.modelId,
    tierAlias: row.tierAlias,
    allowedPlans: row.allowedPlansJson,
    rateIn: row.rateIn,
    rateOut: row.rateOut,
    rateCache: row.rateCache,
    priority: row.priority,
    isActive: row.isActive,
    updatedAt: row.updatedAt,
  }));

  return NextResponse.json({ providers: safeRows }, { status: 200 });
}

export async function POST(request: NextRequest) {
  const admin = await requireAdminOrNull();
  if (!admin) return adminNotFoundResponse();

  const requestId = randomUUID();
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Body tidak valid.", requestId } },
      { status: 400 }
    );
  }

  const parsed = createProviderSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Konfigurasi provider LLM tidak valid.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const ssrf = validateProviderBaseUrl(parsed.data.baseUrl);
  if (!ssrf.valid) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_BASE_URL",
          message: ssrf.reason ?? "Base URL ditolak oleh validator anti-SSRF.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const encryptedApiKey = encryptSecret(parsed.data.apiKey);
  const db = getDb();

  const inserted = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(schema.llmProviders)
      .values({
        name: parsed.data.name,
        publicSlug: parsed.data.publicSlug,
        displayName: parsed.data.displayName,
        publicDescription: parsed.data.publicDescription ?? null,
        protocol: parsed.data.protocol,
        baseUrl: parsed.data.baseUrl,
        encryptedApiKey,
        modelId: parsed.data.modelId,
        tierAlias: parsed.data.tierAlias,
        allowedPlansJson: parsed.data.allowedPlans,
        rateIn: parsed.data.rateIn,
        rateOut: parsed.data.rateOut,
        rateCache: parsed.data.rateCache,
        priority: parsed.data.priority,
        isActive: parsed.data.isActive,
      })
      .returning({
        id: schema.llmProviders.id,
        publicSlug: schema.llmProviders.publicSlug,
        displayName: schema.llmProviders.displayName,
        tierAlias: schema.llmProviders.tierAlias,
      });

    if (row) {
      await tx.insert(schema.auditLogs).values({
        actorId: admin.id,
        action: "llm_provider.create",
        targetType: "llm_provider",
        targetId: row.id,
        metadataJson: {
          publicSlug: row.publicSlug,
          tierAlias: row.tierAlias,
          protocol: parsed.data.protocol,
          requestId,
        },
      });
    }
    return row;
  });

  return NextResponse.json(
    {
      provider: {
        ...inserted,
        maskedApiKey: maskApiKey(parsed.data.apiKey),
      },
      requestId,
    },
    { status: 201 }
  );
}

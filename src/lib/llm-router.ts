import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { LanguageModelV1 } from "ai";
import { and, asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { decryptSecret } from "./crypto";
import {
  canAccessModel,
  getPublicModelBySlug,
  type ModelTierAlias,
  type PlanTier,
} from "./models";
import { validateProviderBaseUrl } from "./ssrf-guard";

export interface ResolvedModelResult {
  model: LanguageModelV1;
  /** Alias netral publik saja — tidak boleh bocor provider/model_id asli ke client */
  publicSlug: ModelTierAlias;
  displayName: string;
}

export class ModelAccessError extends Error {
  readonly code: "MODEL_PLAN_LOCKED" | "PROVIDER_UNAVAILABLE" | "INVALID_BASE_URL";
  readonly status: number;

  constructor(
    code: "MODEL_PLAN_LOCKED" | "PROVIDER_UNAVAILABLE" | "INVALID_BASE_URL",
    message: string,
    status: number
  ) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

function buildModelFromProtocol(params: {
  protocol: "openai_compatible" | "anthropic_compatible" | "gemini_native";
  apiKey: string;
  baseUrl?: string;
  modelId: string;
  extraHeaders?: Record<string, string> | null;
}): LanguageModelV1 {
  if (params.protocol === "anthropic_compatible") {
    const anthropic = createAnthropic({
      apiKey: params.apiKey,
      baseURL: params.baseUrl,
      headers: params.extraHeaders ?? undefined,
    });
    return anthropic(params.modelId);
  }

  if (params.protocol === "gemini_native") {
    const google = createGoogleGenerativeAI({
      apiKey: params.apiKey,
      baseURL: params.baseUrl,
      headers: params.extraHeaders ?? undefined,
    });
    return google(params.modelId);
  }

  const openai = createOpenAI({
    apiKey: params.apiKey,
    baseURL: params.baseUrl,
    headers: params.extraHeaders ?? undefined,
    compatibility: "compatible",
  });
  return openai(params.modelId);
}

/**
 * Resolver model dinamis:
 * 1. Cek hak akses paket pengguna (`allowed_plans_json`) di server (403 jika melanggar).
 * 2. Cari provider aktif prioritas tertinggi di tabel `llm_providers`.
 * 3. Validasi anti-SSRF pada `base_url` dan dekripsi `encrypted_api_key` (AES-256-GCM).
 * 4. Jika belum ada row aktif di DB, fallback ke API key env server.
 */
export async function resolveLanguageModel(params: {
  tierAlias: ModelTierAlias;
  userPlan: PlanTier;
}): Promise<ResolvedModelResult> {
  const meta = getPublicModelBySlug(params.tierAlias);
  if (!meta) {
    throw new ModelAccessError(
      "PROVIDER_UNAVAILABLE",
      "Alias model tidak ditemukan.",
      404
    );
  }

  // 1. Cek tabel `llm_providers` bila DATABASE_URL tersedia
  if (process.env.DATABASE_URL) {
    try {
      const db = getDb();
      const rows = await db
        .select()
        .from(schema.llmProviders)
        .where(
          and(
            eq(schema.llmProviders.tierAlias, params.tierAlias),
            eq(schema.llmProviders.isActive, true)
          )
        )
        .orderBy(asc(schema.llmProviders.priority))
        .limit(1);

      const providerRow = rows[0];
      if (providerRow) {
        const allowed = canAccessModel(
          params.userPlan,
          params.tierAlias,
          providerRow.allowedPlansJson
        );
        if (!allowed) {
          throw new ModelAccessError(
            "MODEL_PLAN_LOCKED",
            `Model "${providerRow.displayName}" tidak tersedia untuk paket ${params.userPlan}.`,
            403
          );
        }

        const ssrf = validateProviderBaseUrl(providerRow.baseUrl);
        if (!ssrf.valid) {
          throw new ModelAccessError(
            "INVALID_BASE_URL",
            ssrf.reason ?? "Base URL provider tidak lolos validasi keamanan.",
            400
          );
        }

        const apiKey = decryptSecret(providerRow.encryptedApiKey);
        return {
          model: buildModelFromProtocol({
            protocol: providerRow.protocol,
            apiKey,
            baseUrl: providerRow.baseUrl,
            modelId: providerRow.modelId,
            extraHeaders: providerRow.extraHeadersJson,
          }),
          publicSlug: params.tierAlias,
          displayName: providerRow.displayName,
        };
      }
    } catch (err) {
      if (err instanceof ModelAccessError) throw err;
      // Lanjut ke fallback env jika DB belum terisi provider
    }
  }

  // 2. Validasi akses paket terhadap konfigurasi default
  if (!canAccessModel(params.userPlan, params.tierAlias)) {
    throw new ModelAccessError(
      "MODEL_PLAN_LOCKED",
      `Model "${meta.displayName}" memerlukan paket berbayar. Upgrade untuk mengakses.`,
      403
    );
  }

  // 3. Fallback ke API key env server
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return {
      model: buildModelFromProtocol({
        protocol: "gemini_native",
        apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
        modelId:
          params.tierAlias === "mini"
            ? "gemini-2.0-flash"
            : "gemini-2.5-pro",
      }),
      publicSlug: params.tierAlias,
      displayName: meta.displayName,
    };
  }

  if (process.env.OPENAI_API_KEY) {
    return {
      model: buildModelFromProtocol({
        protocol: "openai_compatible",
        apiKey: process.env.OPENAI_API_KEY,
        modelId: params.tierAlias === "mini" ? "gpt-4o-mini" : "gpt-4o",
      }),
      publicSlug: params.tierAlias,
      displayName: meta.displayName,
    };
  }

  if (process.env.ANTHROPIC_API_KEY) {
    return {
      model: buildModelFromProtocol({
        protocol: "anthropic_compatible",
        apiKey: process.env.ANTHROPIC_API_KEY,
        modelId:
          params.tierAlias === "mini"
            ? "claude-3-5-haiku-latest"
            : "claude-3-7-sonnet-latest",
      }),
      publicSlug: params.tierAlias,
      displayName: meta.displayName,
    };
  }

  throw new ModelAccessError(
    "PROVIDER_UNAVAILABLE",
    "Belum ada provider LLM aktif di database maupun environment server.",
    503
  );
}

import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { generateText } from "ai";
import { z } from "zod";
import {
  DEFAULT_FRAMEWORK_ID,
  getFrameworkConfig,
  getFrameworkStarterSnapshot,
  isValidFrameworkId,
} from "@/lib/frameworks";
import {
  createBuilderTools,
  fileMapToArray,
  filesArrayToMap,
} from "@/lib/ai-tools";
import { ModelAccessError, resolveLanguageModel } from "@/lib/llm-router";
import { assembleBuilderPrompt } from "@/lib/prompts";

const MAX_AUTO_FIX_ATTEMPTS = 3;

const fixSchema = z.object({
  errorLog: z.string().trim().min(1).max(16000),
  attemptIndex: z.number().int().min(1).default(1),
  frameworkId: z.string().optional(),
  modelTier: z.enum(["mini", "pro", "max", "max-fast"]).default("mini"),
  currentVersion: z.number().int().min(0).default(0),
  files: z
    .array(
      z.object({
        path: z.string().min(1).max(300),
        content: z.string().max(500_000),
      })
    )
    .max(200)
    .optional(),
});

/**
 * Targeted Auto-Fix endpoint (AC-04).
 * Loop breaker keras: maksimal 3 percobaan berurutan agar tidak terjadi infinite token burn.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = randomUUID();
  const { id: projectId } = await context.params;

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

  const parsed = fixSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "errorLog wajib diisi (maks. 16.000 karakter).",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  if (parsed.data.attemptIndex > MAX_AUTO_FIX_ATTEMPTS) {
    return NextResponse.json(
      {
        error: {
          code: "AUTO_FIX_LIMIT_REACHED",
          message:
            "Batas maksimal 3 percobaan Auto-Fix tercapai. Tinjau error log secara manual atau ubah instruksi prompt.",
          requestId,
        },
      },
      { status: 429 }
    );
  }

  const frameworkId =
    parsed.data.frameworkId && isValidFrameworkId(parsed.data.frameworkId)
      ? parsed.data.frameworkId
      : DEFAULT_FRAMEWORK_ID;
  const fwConfig = getFrameworkConfig(frameworkId);

  let resolvedModel;
  try {
    resolvedModel = await resolveLanguageModel({
      tierAlias: parsed.data.modelTier,
      userPlan: "free",
    });
  } catch (err) {
    if (err instanceof ModelAccessError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message, requestId } },
        { status: err.status }
      );
    }
    return NextResponse.json(
      {
        error: {
          code: "MODEL_RESOLUTION_FAILED",
          message: "Gagal menyiapkan model AI untuk Auto-Fix.",
          requestId,
        },
      },
      { status: 500 }
    );
  }

  const baseFiles =
    parsed.data.files && parsed.data.files.length > 0
      ? parsed.data.files
      : getFrameworkStarterSnapshot(frameworkId);
  const fileMap = filesArrayToMap(baseFiles);

  const assembled = assembleBuilderPrompt(
    {
      targetPlatform: fwConfig.targetPlatform,
      frameworkId,
      currentVersion: parsed.data.currentVersion,
      autoFixAttempt: parsed.data.attemptIndex,
      envKeyNamesOnly: [],
      fileTree: Array.from(fileMap.keys()).sort(),
      relevantFiles: fileMapToArray(fileMap).slice(0, 8),
    },
    { isAutoFix: true }
  );

  const patches: Array<{ action: string; path?: string; summary: string }> = [];
  const tools = createBuilderTools(fileMap, (patch) => {
    patches.push({
      action: patch.action,
      path: patch.path,
      summary: patch.summary,
    });
  });

  try {
    const result = await generateText({
      model: resolvedModel.model,
      system: assembled.fullSystemPrompt,
      prompt: `Perbaiki error berikut dengan perubahan minimal:\n\n<error_log>\n${parsed.data.errorLog}\n</error_log>`,
      tools,
      maxSteps: 4,
    });

    return NextResponse.json(
      {
        projectId,
        attemptIndex: parsed.data.attemptIndex,
        maxAttempts: MAX_AUTO_FIX_ATTEMPTS,
        summary: result.text,
        patches,
        files: fileMapToArray(fileMap),
        requestId,
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error: {
          code: "AUTO_FIX_FAILED",
          message:
            err instanceof Error
              ? err.message
              : "Gagal menjalankan Auto-Fix.",
          requestId,
        },
      },
      { status: 500 }
    );
  }
}

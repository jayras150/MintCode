import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { streamText } from "ai";
import { z } from "zod";
import {
  DEFAULT_FRAMEWORK_ID,
  getFrameworkConfig,
  getFrameworkStarterSnapshot,
  isValidFrameworkId,
  type FrameworkId,
} from "@/lib/frameworks";
import {
  createBuilderTools,
  fileMapToArray,
  filesArrayToMap,
} from "@/lib/ai-tools";
import { ModelAccessError, resolveLanguageModel } from "@/lib/llm-router";
import { assembleBuilderPrompt } from "@/lib/prompts";
import { registerChatStream, releaseChatStream } from "@/lib/stream-registry";
import { getCurrentAppUser, resolveServerUserPlan } from "@/lib/auth";
import {
  checkRateLimit,
  extractClientIp,
  getSecondsUntilNextUtcDay,
  getUtcDateKey,
} from "@/lib/rate-limit";

const FREE_DAILY_MESSAGE_LIMIT = 7;

const sendMessageSchema = z.object({
  prompt: z.string().trim().min(1).max(16000),
  frameworkId: z.string().optional(),
  modelTier: z.enum(["mini", "pro", "max", "max-fast"]).default("mini"),
  currentVersion: z.number().int().min(0).default(0),
  instructionsMd: z.string().max(4000).optional(),
  envKeyNamesOnly: z.array(z.string().max(128)).max(100).optional(),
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

function formatSseEvent(event: string, data: unknown): Uint8Array {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  return new TextEncoder().encode(payload);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = randomUUID();
  const { id: chatId } = await context.params;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_JSON",
          message: "Body request harus berupa JSON valid.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const parsed = sendMessageSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Prompt wajib berisi 1–16.000 karakter.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const frameworkId: FrameworkId =
    parsed.data.frameworkId && isValidFrameworkId(parsed.data.frameworkId)
      ? parsed.data.frameworkId
      : DEFAULT_FRAMEWORK_ID;
  const fwConfig = getFrameworkConfig(frameworkId);
  const userPlan = await resolveServerUserPlan();

  // Batas kuota harian paket Free: 7 pesan/hari (AC-05)
  if (userPlan === "free") {
    const currentUser = await getCurrentAppUser();
    const subjectKey = currentUser
      ? `user:${currentUser.id}`
      : `ip:${extractClientIp(request.headers)}`;
    const quota = await checkRateLimit({
      key: `quota:free:${getUtcDateKey()}:${subjectKey}`,
      limit: FREE_DAILY_MESSAGE_LIMIT,
      windowSeconds: getSecondsUntilNextUtcDay(),
    });
    if (!quota.allowed) {
      return NextResponse.json(
        {
          error: {
            code: "QUOTA_EXCEEDED",
            message: `Batas harian paket Free (${FREE_DAILY_MESSAGE_LIMIT} pesan/hari) telah tercapai. Upgrade ke Pro atau coba lagi setelah reset harian.`,
            requestId,
          },
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(quota.retryAfterSeconds),
          },
        }
      );
    }
  }

  let resolvedModel;
  try {
    resolvedModel = await resolveLanguageModel({
      tierAlias: parsed.data.modelTier,
      userPlan,
    });
  } catch (err) {
    if (err instanceof ModelAccessError) {
      return NextResponse.json(
        {
          error: {
            code: err.code,
            message: err.message,
            requestId,
          },
        },
        { status: err.status }
      );
    }
    return NextResponse.json(
      {
        error: {
          code: "MODEL_RESOLUTION_FAILED",
          message: "Gagal memilih model AI.",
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

  const assembled = assembleBuilderPrompt({
    targetPlatform: fwConfig.targetPlatform,
    frameworkId,
    currentVersion: parsed.data.currentVersion,
    instructionsMd: parsed.data.instructionsMd ?? null,
    envKeyNamesOnly: parsed.data.envKeyNamesOnly ?? [],
    fileTree: Array.from(fileMap.keys()).sort(),
    relevantFiles: fileMapToArray(fileMap).slice(0, 8),
  });

  const controller = registerChatStream(chatId);

  const stream = new ReadableStream<Uint8Array>({
    async start(streamController) {
      const send = (event: string, data: unknown) => {
        try {
          streamController.enqueue(formatSseEvent(event, data));
        } catch {
          // Abaikan jika stream sudah ditutup client
        }
      };

      send("plan", {
        chatId,
        requestId,
        model: resolvedModel.displayName,
        modelSlug: resolvedModel.publicSlug,
        frameworkId,
        message: `Menyusun perubahan untuk proyek ${fwConfig.shortLabel}...`,
      });

      const tools = createBuilderTools(fileMap, (patch) => {
        send("file_patch", {
          action: patch.action,
          path: patch.path,
          packages: patch.packages,
          summary: patch.summary,
        });
      });

      try {
        const result = streamText({
          model: resolvedModel.model,
          system: assembled.fullSystemPrompt,
          prompt: parsed.data.prompt,
          tools,
          maxSteps: 6,
          abortSignal: controller.signal,
        });

        for await (const part of result.fullStream) {
          if (controller.signal.aborted) break;
          switch (part.type) {
            case "text-delta":
              send("text_delta", { delta: part.textDelta });
              break;
            case "tool-call":
              send("tool_call", {
                toolCallId: part.toolCallId,
                toolName: part.toolName,
                args: part.args,
              });
              break;
            case "tool-result":
              send("tool_result", {
                toolCallId: part.toolCallId,
                toolName: part.toolName,
                result: part.result,
              });
              break;
            case "error":
              send("error", {
                code: "STREAM_ERROR",
                message: "Terjadi error saat streaming dari model AI.",
                requestId,
              });
              break;
            default:
              break;
          }
        }

        if (controller.signal.aborted) {
          send("done", {
            status: "cancelled",
            chatId,
            requestId,
          });
          return;
        }

        const usage = await result.usage;
        send("preview_ready", {
          version: parsed.data.currentVersion + 1,
          filesCount: fileMap.size,
          files: fileMapToArray(fileMap),
        });
        send("done", {
          status: "completed",
          chatId,
          version: parsed.data.currentVersion + 1,
          usage: {
            tokensIn: usage.promptTokens ?? 0,
            tokensOut: usage.completionTokens ?? 0,
          },
          requestId,
        });
      } catch (err) {
        if (controller.signal.aborted) {
          send("done", { status: "cancelled", chatId, requestId });
        } else {
          send("error", {
            code: "GENERATION_FAILED",
            message:
              err instanceof Error
                ? err.message
                : "Gagal menjalankan generasi AI.",
            requestId,
          });
          send("done", { status: "error", chatId, requestId });
        }
      } finally {
        releaseChatStream(chatId, controller);
        try {
          streamController.close();
        } catch {
          // Already closed
        }
      }
    },
    cancel() {
      controller.abort();
      releaseChatStream(chatId, controller);
    },
  });

  return new NextResponse(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Request-Id": requestId,
    },
  });
}

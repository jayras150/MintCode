import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { z } from "zod";
import { DEFAULT_FRAMEWORK_ID, getFrameworkConfig, isValidFrameworkId } from "@/lib/frameworks";

const createChatSchema = z.object({
  projectName: z.string().min(1).max(120).optional(),
  title: z.string().min(1).max(160).optional(),
  frameworkId: z.string().optional(),
  modelTier: z.enum(["mini", "pro", "max", "max-fast"]).optional(),
});

export async function POST(request: NextRequest) {
  const requestId = randomUUID();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const parsed = createChatSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_REQUEST",
          message: "Payload pembuatan chat tidak valid.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const frameworkId =
    parsed.data.frameworkId && isValidFrameworkId(parsed.data.frameworkId)
      ? parsed.data.frameworkId
      : DEFAULT_FRAMEWORK_ID;
  const fwConfig = getFrameworkConfig(frameworkId);
  const projectId = randomUUID();
  const chatId = randomUUID();

  return NextResponse.json(
    {
      projectId,
      chatId,
      projectName: parsed.data.projectName ?? `Proyek ${fwConfig.displayName}`,
      title: parsed.data.title ?? "Chat Baru",
      frameworkId: fwConfig.id,
      targetPlatform: fwConfig.targetPlatform,
      modelTier: parsed.data.modelTier ?? "mini",
      initialVersion: 0,
      requestId,
    },
    { status: 201 }
  );
}

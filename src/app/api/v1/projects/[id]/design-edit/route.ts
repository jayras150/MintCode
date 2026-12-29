import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { z } from "zod";
import { assertSafeProjectPath } from "@/lib/path-safety";

const designEditSchema = z.object({
  filePath: z.string().min(1).max(300),
  search: z.string().min(1).max(4000),
  replace: z.string().max(4000),
  currentContent: z.string().max(500_000),
  propertyLabel: z.string().max(80).optional(),
});

/**
 * Design Mode Visual Edit endpoint (`POST /api/v1/projects/:id/design-edit`).
 * Menyimpan patch properti visual (teks/class Tailwind/style) tanpa menghabiskan kuota LLM.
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
      { error: { code: "INVALID_JSON", message: "Body tidak valid.", requestId } },
      { status: 400 }
    );
  }

  const parsed = designEditSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Payload Design Mode tidak valid.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  let safePath: string;
  try {
    safePath = assertSafeProjectPath(parsed.data.filePath);
  } catch (err) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_FILE_PATH",
          message: err instanceof Error ? err.message : "Path file tidak valid.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  if (!parsed.data.currentContent.includes(parsed.data.search)) {
    return NextResponse.json(
      {
        error: {
          code: "TARGET_NOT_FOUND",
          message: `Potongan target tidak ditemukan di ${safePath}.`,
          requestId,
        },
      },
      { status: 409 }
    );
  }

  const updatedContent = parsed.data.currentContent.replace(
    parsed.data.search,
    parsed.data.replace
  );

  return NextResponse.json(
    {
      projectId,
      filePath: safePath,
      propertyLabel: parsed.data.propertyLabel ?? "visual_edit",
      updatedContent,
      creditsUsed: 0,
      requestId,
    },
    { status: 200 }
  );
}

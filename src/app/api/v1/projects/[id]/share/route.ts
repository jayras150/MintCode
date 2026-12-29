import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";

const shareSchema = z.object({
  visibility: z.enum(["private", "unlisted", "public"]),
});

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

  const parsed = shareSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_VISIBILITY",
          message: "visibility harus private, unlisted, atau public.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  if (process.env.DATABASE_URL && UUID_REGEX.test(projectId)) {
    try {
      const db = getDb();
      await db
        .update(schema.projects)
        .set({
          visibility: parsed.data.visibility,
          updatedAt: new Date(),
        })
        .where(eq(schema.projects.id, projectId));
    } catch {
      return NextResponse.json(
        {
          error: {
            code: "SHARE_UPDATE_FAILED",
            message: "Gagal memperbarui visibilitas proyek.",
            requestId,
          },
        },
        { status: 500 }
      );
    }
  }

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? request.nextUrl.origin).replace(
    /\/$/,
    ""
  );
  const previewUrl =
    parsed.data.visibility === "private"
      ? null
      : `${appUrl}/chat/${encodeURIComponent(projectId)}?mode=readonly`;

  return NextResponse.json(
    {
      projectId,
      visibility: parsed.data.visibility,
      previewUrl,
      requestId,
    },
    { status: 200 }
  );
}

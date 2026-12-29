import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getCurrentAppUser } from "@/lib/auth";
import { encryptSecret } from "@/lib/crypto";

const upsertEnvSchema = z.object({
  key: z
    .string()
    .trim()
    .min(1)
    .max(128)
    .regex(/^[A-Z_][A-Z0-9_]*$/, "Nama key harus UPPER_SNAKE_CASE."),
  value: z.string().min(1).max(8000),
  scope: z
    .enum(["development", "preview", "production"])
    .default("development"),
});

const deleteEnvSchema = z.object({
  key: z.string().trim().min(1).max(128),
  scope: z
    .enum(["development", "preview", "production"])
    .default("development"),
});

async function assertProjectOwner(projectId: string, userId: string) {
  const db = getDb();
  const rows = await db
    .select({ id: schema.projects.id, ownerId: schema.projects.ownerId })
    .from(schema.projects)
    .where(eq(schema.projects.id, projectId))
    .limit(1);
  return Boolean(rows[0] && rows[0].ownerId === userId);
}

/**
 * GET /api/v1/projects/:id/env
 * Hanya mengembalikan NAMA KEY & scope (nilai secret TIDAK pernah dikembalikan ke client maupun LLM).
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = randomUUID();
  const { id: projectId } = await context.params;
  const user = await getCurrentAppUser();
  if (!user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Login diperlukan.", requestId } },
      { status: 401 }
    );
  }

  const isOwner = await assertProjectOwner(projectId, user.id);
  if (!isOwner) {
    return NextResponse.json(
      { error: { code: "FORBIDDEN", message: "Akses proyek ditolak.", requestId } },
      { status: 403 }
    );
  }

  const db = getDb();
  const rows = await db
    .select({
      id: schema.projectEnvVars.id,
      key: schema.projectEnvVars.key,
      scope: schema.projectEnvVars.scope,
      updatedAt: schema.projectEnvVars.updatedAt,
    })
    .from(schema.projectEnvVars)
    .where(eq(schema.projectEnvVars.projectId, projectId));

  return NextResponse.json(
    {
      envVars: rows.map((r) => ({ ...r, hasValue: true })),
      requestId,
    },
    { status: 200 }
  );
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = randomUUID();
  const { id: projectId } = await context.params;
  const user = await getCurrentAppUser();
  if (!user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Login diperlukan.", requestId } },
      { status: 401 }
    );
  }

  const isOwner = await assertProjectOwner(projectId, user.id);
  if (!isOwner) {
    return NextResponse.json(
      { error: { code: "FORBIDDEN", message: "Akses proyek ditolak.", requestId } },
      { status: 403 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Body tidak valid.", requestId } },
      { status: 400 }
    );
  }

  const parsed = upsertEnvSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Format env var tidak valid (key harus UPPER_SNAKE_CASE).",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  const encryptedValue = encryptSecret(parsed.data.value);
  const db = getDb();

  await db
    .insert(schema.projectEnvVars)
    .values({
      projectId,
      key: parsed.data.key,
      encryptedValue,
      scope: parsed.data.scope,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [
        schema.projectEnvVars.projectId,
        schema.projectEnvVars.key,
        schema.projectEnvVars.scope,
      ],
      set: {
        encryptedValue,
        updatedAt: new Date(),
      },
    });

  return NextResponse.json(
    {
      status: "saved",
      key: parsed.data.key,
      scope: parsed.data.scope,
      requestId,
    },
    { status: 200 }
  );
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = randomUUID();
  const { id: projectId } = await context.params;
  const user = await getCurrentAppUser();
  if (!user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Login diperlukan.", requestId } },
      { status: 401 }
    );
  }

  const isOwner = await assertProjectOwner(projectId, user.id);
  if (!isOwner) {
    return NextResponse.json(
      { error: { code: "FORBIDDEN", message: "Akses proyek ditolak.", requestId } },
      { status: 403 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Body tidak valid.", requestId } },
      { status: 400 }
    );
  }

  const parsed = deleteEnvSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Key & scope wajib diisi.", requestId } },
      { status: 400 }
    );
  }

  const db = getDb();
  await db
    .delete(schema.projectEnvVars)
    .where(
      and(
        eq(schema.projectEnvVars.projectId, projectId),
        eq(schema.projectEnvVars.key, parsed.data.key),
        eq(schema.projectEnvVars.scope, parsed.data.scope)
      )
    );

  return NextResponse.json(
    {
      status: "deleted",
      key: parsed.data.key,
      scope: parsed.data.scope,
      requestId,
    },
    { status: 200 }
  );
}

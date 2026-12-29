import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { z } from "zod";
import { getCurrentAppUser } from "@/lib/auth";
import {
  DEFAULT_FRAMEWORK_ID,
  getFrameworkStarterSnapshot,
  isValidFrameworkId,
} from "@/lib/frameworks";
import { assertSafeProjectPath } from "@/lib/path-safety";

const deploySchema = z.object({
  projectName: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Nama proyek Vercel hanya boleh huruf kecil, angka, dan tanda hubung."),
  frameworkId: z.string().optional(),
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
 * Deploy to Vercel (1-Klik) via REST API (kompatibel Vercel Hobby/Free tanpa webhook Pro).
 * Endpoint: POST /api/v1/projects/:id/deploy/vercel
 * Setelah deploy dimulai, client memantau status lewat:
 *   GET /api/v1/projects/:id/deployments/:deploymentId/status
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = randomUUID();
  const { id: projectId } = await context.params;

  const user = await getCurrentAppUser();
  if (!user) {
    return NextResponse.json(
      {
        error: {
          code: "UNAUTHORIZED",
          message: "Silakan login terlebih dahulu untuk Deploy to Vercel.",
          requestId,
        },
      },
      { status: 401 }
    );
  }

  if (user.planTier === "free") {
    return NextResponse.json(
      {
        error: {
          code: "PLAN_LOCKED",
          message:
            "Deploy to Vercel (1-Klik) hanya tersedia untuk paket Pro dan Team.",
          requestId,
        },
      },
      { status: 403 }
    );
  }

  const vercelToken = process.env.VERCEL_API_TOKEN;
  if (!vercelToken) {
    return NextResponse.json(
      {
        error: {
          code: "VERCEL_TOKEN_NOT_CONFIGURED",
          message:
            "VERCEL_API_TOKEN belum dikonfigurasi di server. Hubungkan OAuth Vercel terlebih dahulu.",
          requestId,
        },
      },
      { status: 500 }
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

  const parsed = deploySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "projectName Vercel tidak valid (gunakan kebab-case).",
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

  const sourceFiles =
    parsed.data.files && parsed.data.files.length > 0
      ? parsed.data.files
      : getFrameworkStarterSnapshot(frameworkId);

  let safeFiles: Array<{ file: string; data: string }>;
  try {
    safeFiles = sourceFiles.map((f) => ({
      file: assertSafeProjectPath(f.path),
      data: f.content,
    }));
  } catch (err) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_FILE_PATH",
          message: err instanceof Error ? err.message : "Path file tidak aman.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  try {
    const res = await fetch("https://api.vercel.com/v13/deployments", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${vercelToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: parsed.data.projectName,
        files: safeFiles,
        projectSettings: {
          framework:
            frameworkId === "nextjs"
              ? "nextjs"
              : frameworkId === "react_vite" || frameworkId === "vue_vite"
                ? "vite"
                : frameworkId === "sveltekit"
                  ? "sveltekit"
                  : null,
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return NextResponse.json(
        {
          error: {
            code: "VERCEL_DEPLOY_FAILED",
            message: `Gagal memulai deployment Vercel (HTTP ${res.status}): ${errText.slice(0, 180)}`,
            requestId,
          },
        },
        { status: 502 }
      );
    }

    const data = (await res.json()) as {
      id?: string;
      url?: string;
      readyState?: string;
    };

    const deploymentId = data.id ?? "";
    return NextResponse.json(
      {
        projectId,
        deploymentId,
        url: data.url ? `https://${data.url}` : null,
        status: data.readyState === "READY" ? "ready" : "building",
        statusPollUrl: deploymentId
          ? `/api/v1/projects/${encodeURIComponent(projectId)}/deployments/${encodeURIComponent(deploymentId)}/status`
          : null,
        requestId,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error: {
          code: "VERCEL_DEPLOY_ERROR",
          message:
            err instanceof Error
              ? err.message
              : "Terjadi kesalahan saat deploy ke Vercel.",
          requestId,
        },
      },
      { status: 500 }
    );
  }
}

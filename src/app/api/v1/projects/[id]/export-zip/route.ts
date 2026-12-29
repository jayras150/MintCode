import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import {
  DEFAULT_FRAMEWORK_ID,
  getFrameworkStarterSnapshot,
  isValidFrameworkId,
} from "@/lib/frameworks";
import { canExportZip } from "@/lib/models";
import { resolveServerUserPlan } from "@/lib/auth";
import { buildProjectZipBuffer } from "@/lib/zip-builder";

/**
 * Export ZIP 1-Klik beserta `.env.example` (AC-12).
 * WAJIB diblokir HTTP 403 PLAN_LOCKED di server untuk user `Free`.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = randomUUID();
  const { id: projectId } = await context.params;
  const userPlan = await resolveServerUserPlan();

  if (!canExportZip(userPlan)) {
    return NextResponse.json(
      {
        error: {
          code: "PLAN_LOCKED",
          message:
            "Export ZIP hanya tersedia untuk paket Pro dan Team. Upgrade paket Anda untuk mengunduh source code.",
          requestId,
        },
      },
      { status: 403 }
    );
  }

  const fwParam = request.nextUrl.searchParams.get("framework") ?? "";
  const frameworkId = isValidFrameworkId(fwParam)
    ? fwParam
    : DEFAULT_FRAMEWORK_ID;
  const files = getFrameworkStarterSnapshot(frameworkId);
  const zipBuffer = buildProjectZipBuffer(files, []);

  return new NextResponse(new Uint8Array(zipBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="mintcode-${projectId.replace(/[^a-zA-Z0-9_-]/g, "")}.zip"`,
      "X-Request-Id": requestId,
    },
  });
}

import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";

type NormalizedDeployStatus =
  | "queued"
  | "building"
  | "ready"
  | "error"
  | "cancelled";

interface VercelDeploymentResponse {
  id?: string;
  url?: string;
  readyState?: string;
  errorMessage?: string | null;
}

function mapVercelReadyState(readyState?: string): NormalizedDeployStatus {
  switch (readyState) {
    case "QUEUED":
    case "INITIALIZING":
      return "queued";
    case "BUILDING":
      return "building";
    case "READY":
      return "ready";
    case "CANCELED":
      return "cancelled";
    case "ERROR":
    default:
      return "error";
  }
}

/**
 * Polling status deployment Vercel (kompatibel dengan Vercel Hobby/Free — tanpa webhook Pro).
 * Endpoint: GET /api/v1/projects/:id/deployments/:deploymentId/status
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string; deploymentId: string }> }
) {
  const requestId = randomUUID();
  const { id: projectId, deploymentId } = await context.params;

  if (!projectId || !deploymentId) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_PARAMS",
          message: "projectId dan deploymentId wajib diisi.",
          requestId,
        },
      },
      { status: 400 }
    );
  }

  // Ambil token dari env server (Fase 3: dekripsi dari tabel `integrations` per user/proyek)
  const vercelToken = process.env.VERCEL_API_TOKEN;
  if (!vercelToken) {
    return NextResponse.json(
      {
        error: {
          code: "VERCEL_TOKEN_NOT_CONFIGURED",
          message:
            "VERCEL_API_TOKEN belum dikonfigurasi di server. Hubungkan akun Vercel via OAuth terlebih dahulu.",
          requestId,
        },
      },
      { status: 500 }
    );
  }

  const teamId = request.nextUrl.searchParams.get("teamId");
  const apiUrl = new URL(
    `https://api.vercel.com/v13/deployments/${encodeURIComponent(deploymentId)}`
  );
  if (teamId) {
    apiUrl.searchParams.set("teamId", teamId);
  }

  try {
    const res = await fetch(apiUrl.toString(), {
      method: "GET",
      headers: {
        Authorization: `Bearer ${vercelToken}`,
      },
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json(
        {
          error: {
            code: "VERCEL_STATUS_FETCH_FAILED",
            message: "Gagal mengambil status deployment dari Vercel API.",
            requestId,
          },
        },
        { status: res.status === 404 ? 404 : 502 }
      );
    }

    const data = (await res.json()) as VercelDeploymentResponse;
    const status = mapVercelReadyState(data.readyState);

    return NextResponse.json(
      {
        projectId,
        deploymentId: data.id ?? deploymentId,
        status,
        rawState: data.readyState ?? "UNKNOWN",
        url: data.url ? `https://${data.url}` : null,
        errorSummary: status === "error" ? (data.errorMessage ?? "Build gagal.") : null,
        requestId,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "VERCEL_POLLING_ERROR",
          message: "Terjadi kesalahan saat melakukan polling status deployment Vercel.",
          requestId,
        },
      },
      { status: 500 }
    );
  }
}

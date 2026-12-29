import { NextResponse } from "next/server";
import { randomUUID } from "crypto";

export async function GET() {
  const requestId = randomUUID();
  return NextResponse.json(
    {
      status: "ok",
      service: "mintcode",
      phase: "phase-1-foundation",
      timestamp: new Date().toISOString(),
      requestId,
    },
    { status: 200 }
  );
}

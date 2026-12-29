import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { abortChatStream } from "@/lib/stream-registry";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = randomUUID();
  const { id: chatId } = await context.params;
  const stopped = abortChatStream(chatId);

  return NextResponse.json(
    {
      chatId,
      status: stopped ? "cancelled" : "idle",
      stopped,
      requestId,
    },
    { status: 200 }
  );
}

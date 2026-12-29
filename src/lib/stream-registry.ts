/**
 * Registry AbortController per chatId agar POST /api/v1/chats/:id/stop
 * dapat menghentikan streaming LLM aktif dalam < 2 detik.
 */
const activeStreams = new Map<string, AbortController>();

export function registerChatStream(chatId: string): AbortController {
  // Batalkan stream lama bila masih menggantung pada chatId yang sama
  const previous = activeStreams.get(chatId);
  if (previous) {
    previous.abort();
  }
  const controller = new AbortController();
  activeStreams.set(chatId, controller);
  return controller;
}

export function releaseChatStream(chatId: string, controller: AbortController): void {
  if (activeStreams.get(chatId) === controller) {
    activeStreams.delete(chatId);
  }
}

export function abortChatStream(chatId: string): boolean {
  const controller = activeStreams.get(chatId);
  if (!controller) return false;
  controller.abort();
  activeStreams.delete(chatId);
  return true;
}

/**
 * Sanitasi path file untuk mencegah path traversal (../, absolute path, Windows drive letter, dll).
 */
export function normalizeProjectPath(rawPath: string): string | null {
  if (!rawPath || typeof rawPath !== "string") return null;
  if (rawPath.includes("\0")) return null;

  const replaced = rawPath.replaceAll("\\", "/").trim();
  if (
    replaced.length === 0 ||
    replaced.startsWith("/") ||
    /^[a-zA-Z]:/.test(replaced)
  ) {
    return null;
  }

  const segments = replaced.split("/").filter((seg) => seg.length > 0 && seg !== ".");
  if (segments.length === 0) return null;

  for (const seg of segments) {
    if (seg === "..") return null;
  }

  const joined = segments.join("/");
  // Lindungi file internal/kredensial sensitif
  if (
    joined === ".env" ||
    joined === ".env.local" ||
    joined.startsWith(".env.") && joined !== ".env.example"
  ) {
    return null;
  }

  return joined;
}

export function assertSafeProjectPath(rawPath: string): string {
  const safe = normalizeProjectPath(rawPath);
  if (!safe) {
    throw new Error(`Path file tidak valid atau tidak diizinkan: "${rawPath}"`);
  }
  return safe;
}

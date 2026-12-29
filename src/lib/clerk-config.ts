/**
 * Strictly validates that NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY is a real Clerk key
 * (not a template placeholder like `pk_test_your_key_here` or `pk_test_ci_placeholder`).
 *
 * Real Clerk publishable keys encode the Frontend API hostname in base64 after
 * the `pk_test_` / `pk_live_` prefix and end with `$`.
 */
export function isClerkConfigured(): boolean {
  const key = (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "").trim();
  const prefix = key.startsWith("pk_test_")
    ? "pk_test_"
    : key.startsWith("pk_live_")
      ? "pk_live_"
      : null;

  if (!prefix) return false;
  const encoded = key.slice(prefix.length);
  if (encoded.length < 16 || /placeholder|your_|xxx|ganti/i.test(encoded)) {
    return false;
  }

  try {
    const decoded = atob(encoded);
    return /^[a-z0-9.-]+\.[a-z]{2,}\$$/i.test(decoded);
  } catch {
    return false;
  }
}

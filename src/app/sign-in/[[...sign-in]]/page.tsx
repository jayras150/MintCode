import Link from "next/link";
import { SignIn } from "@clerk/nextjs";
import { Sparkles } from "lucide-react";

function isClerkConfigured(): boolean {
  const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";
  return (
    (key.startsWith("pk_test_") || key.startsWith("pk_live_")) &&
    !key.includes("placeholder") &&
    key.length > 20
  );
}

export default function SignInPage() {
  const clerkReady = isClerkConfigured();

  return (
    <main className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-md flex-col items-center justify-center px-4 py-12">
      {clerkReady ? (
        <SignIn
          path="/sign-in"
          routing="path"
          signUpUrl="/sign-up"
          fallbackRedirectUrl="/"
        />
      ) : (
        <div className="w-full rounded-2xl border bg-card p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Sparkles className="h-4 w-4" />
            </span>
            <h1 className="text-lg font-semibold text-foreground">
              Sign in to MintCode
            </h1>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Authentication is powered by Clerk. Add your real{" "}
            <code className="rounded bg-muted px-1 py-0.5">
              NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
            </code>{" "}
            and{" "}
            <code className="rounded bg-muted px-1 py-0.5">
              CLERK_SECRET_KEY
            </code>{" "}
            to <code className="rounded bg-muted px-1 py-0.5">.env.local</code>{" "}
            to enable live Google, GitHub, and email sign-in.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <Link
              href="/chat/demo"
              className="inline-flex h-9 items-center justify-center rounded-lg bg-primary px-4 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              Continue to Demo Workspace
            </Link>
            <Link
              href="/sign-up"
              className="inline-flex h-9 items-center justify-center rounded-lg border bg-background px-4 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              Create an account
            </Link>
          </div>
        </div>
      )}
    </main>
  );
}

import Link from "next/link";
import { Check, Lock } from "lucide-react";
import { PUBLIC_MODEL_ALIASES } from "@/lib/models";

interface PlanCard {
  name: string;
  priceLabel: string;
  subLabel: string;
  quota: string;
  limits: string;
  highlight?: boolean;
  ctaLabel: string;
  features: Array<{ text: string; locked?: boolean }>;
}

const PLANS: PlanCard[] = [
  {
    name: "Free",
    priceLabel: "IDR 0",
    subLabel: "Forever free tier",
    quota: "7 messages/day + 1x trial after phone OTP verification",
    limits: "Up to 3 projects · 25 MB/project",
    ctaLabel: "Start Free",
    features: [
      { text: "Access to Builder Fast model" },
      { text: "6 starter framework templates (including Expo)" },
      { text: "Shareable preview links (Public / Unlisted)" },
      { text: "ZIP Export locked on Free plan", locked: true },
      { text: "Builder Pro / Max models locked", locked: true },
    ],
  },
  {
    name: "Pro",
    priceLabel: "IDR 149,000–249,000",
    subLabel: "/month (secure local billing)",
    quota: "Monthly credits + 65-day rollover",
    limits: "Up to 50 projects · 250 MB/project",
    highlight: true,
    ctaLabel: "Choose Pro",
    features: [
      { text: "Access to Builder Fast, Builder Pro & Builder Max" },
      { text: "1-click ZIP Export including .env.example" },
      { text: "1-click Deploy to Vercel & GitHub Sync" },
      { text: "Design Mode & full version history" },
      { text: "Third-party model training opt-out" },
    ],
  },
  {
    name: "Team",
    priceLabel: "IDR 349,000",
    subLabel: "/seat/month (secure local billing)",
    quota: "Per-seat credits + 1-year shared pool",
    limits: "Fair unlimited · 1 GB/project",
    ctaLabel: "Contact Sales",
    features: [
      { text: "Everything in Pro + Builder Max Fast" },
      { text: "Team RBAC (owner, billing, member)" },
      { text: "Private templates & shared credit pool" },
      { text: "Cross-member token usage analytics" },
    ],
  },
];

export default function PricingPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <div className="mx-auto max-w-2xl text-center">
        <span className="inline-flex rounded-full border bg-muted/60 px-3 py-1 text-xs font-medium text-muted-foreground">
          Secure IDR payments (QRIS · Virtual Account · e-Wallet · Card)
        </span>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
          Pricing &amp; Quotas
        </h1>
        <p className="mt-3 text-sm text-muted-foreground sm:text-base">
          Transparent plans with server-enforced model access and credit limits.
          Upgrade anytime with secure, idempotent billing.
        </p>
      </div>

      <section className="mt-10 grid gap-6 lg:grid-cols-3">
        {PLANS.map((plan) => (
          <div
            key={plan.name}
            className={`flex flex-col rounded-2xl border bg-card p-6 shadow-sm ${
              plan.highlight ? "border-foreground ring-1 ring-foreground/20" : ""
            }`}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground">
                {plan.name}
              </h2>
              {plan.highlight && (
                <span className="rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-medium text-primary-foreground">
                  Popular
                </span>
              )}
            </div>

            <div className="mt-4">
              <p className="text-2xl font-bold tracking-tight text-foreground">
                {plan.priceLabel}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {plan.subLabel}
              </p>
            </div>

            <div className="mt-4 space-y-1 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">{plan.quota}</p>
              <p>{plan.limits}</p>
            </div>

            <ul className="mt-5 flex-1 space-y-2.5 text-sm">
              {plan.features.map((feat) => (
                <li
                  key={feat.text}
                  className={`flex items-start gap-2 ${
                    feat.locked ? "text-muted-foreground" : "text-foreground"
                  }`}
                >
                  {feat.locked ? (
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  ) : (
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  )}
                  <span className="text-xs leading-relaxed sm:text-sm">
                    {feat.text}
                  </span>
                </li>
              ))}
            </ul>

            <Link
              href={plan.name === "Free" ? "/sign-up" : "/chat/demo"}
              className={`mt-6 inline-flex h-10 items-center justify-center rounded-lg px-4 text-sm font-medium transition-opacity hover:opacity-90 ${
                plan.highlight
                  ? "bg-primary text-primary-foreground"
                  : "border bg-background text-foreground hover:bg-muted"
              }`}
            >
              {plan.ctaLabel}
            </Link>
          </div>
        ))}
      </section>

      <section className="mt-12 rounded-2xl border bg-card p-6 shadow-sm">
        <h2 className="text-base font-semibold text-foreground">
          Model Access by Plan
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Model access and ZIP export gating are strictly enforced on the server
          (HTTP 403 when outside plan entitlements).
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-sm">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th className="py-2.5 pr-4 font-medium">Model Alias</th>
                <th className="py-2.5 px-4 font-medium">Free</th>
                <th className="py-2.5 px-4 font-medium">Pro</th>
                <th className="py-2.5 pl-4 font-medium">Team</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {PUBLIC_MODEL_ALIASES.map((m) => (
                <tr key={m.slug}>
                  <td className="py-3 pr-4">
                    <p className="font-medium text-foreground">
                      {m.displayName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {m.description}
                    </p>
                  </td>
                  <td className="py-3 px-4">
                    {m.allowedPlans.includes("free") ? (
                      <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Lock className="h-4 w-4 text-muted-foreground" />
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {m.allowedPlans.includes("pro") ? (
                      <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Lock className="h-4 w-4 text-muted-foreground" />
                    )}
                  </td>
                  <td className="py-3 pl-4">
                    {m.allowedPlans.includes("team") ? (
                      <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Lock className="h-4 w-4 text-muted-foreground" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-6 rounded-2xl border bg-muted/30 p-5 text-xs text-muted-foreground">
        <p className="font-medium text-foreground">Credit Top-Ups</p>
        <p className="mt-1">
          Starting from <strong>IDR 50,000</strong> via QRIS, Virtual Account,
          or e-Wallet. Top-up credits remain valid for 12 months from purchase
          and are deducted FIFO: daily_grant &rarr; monthly_grant/rollover (65
          days) &rarr; purchased.
        </p>
      </section>
    </main>
  );
}

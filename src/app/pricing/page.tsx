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
    priceLabel: "Rp 0",
    subLabel: "Selamanya (draft awal)",
    quota: "7 pesan/hari + trial 1x setelah verifikasi OTP HP",
    limits: "Maks. 3 proyek · 25 MB/proyek",
    ctaLabel: "Mulai Gratis",
    features: [
      { text: "Akses model Builder Fast" },
      { text: "6 framework starter template (termasuk Expo)" },
      { text: "Preview link (Public / Unlisted)" },
      { text: "Export ZIP diblokir untuk paket Free", locked: true },
      { text: "Model Builder Pro / Max terkunci", locked: true },
    ],
  },
  {
    name: "Pro",
    priceLabel: "Rp 149.000–249.000",
    subLabel: "/bulan (draft harga IDR · Xendit)",
    quota: "Kredit bulanan + rollover 65 hari",
    limits: "Maks. 50 proyek · 250 MB/proyek",
    highlight: true,
    ctaLabel: "Pilih Pro (Fase 3)",
    features: [
      { text: "Akses Builder Fast, Builder Pro & Builder Max" },
      { text: "Export ZIP 1-klik termasuk .env.example" },
      { text: "Deploy to Vercel (1-klik) & GitHub Sync" },
      { text: "Design Mode & riwayat versi lengkap" },
      { text: "Opt-out pelatihan model pihak ketiga" },
    ],
  },
  {
    name: "Team",
    priceLabel: "Rp 349.000",
    subLabel: "/user/bulan (draft harga IDR · Xendit)",
    quota: "Kredit per kursi + shared pool 1 tahun",
    limits: "Unlimited wajar · 1 GB/proyek",
    ctaLabel: "Hubungi Tim (Fase 3)",
    features: [
      { text: "Semua fitur Pro + akses Builder Max Fast" },
      { text: "RBAC tim (owner, billing, member)" },
      { text: "Template internal & shared credit pool" },
      { text: "Analitik pemakaian token lintas anggota" },
    ],
  },
];

export default function PricingPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <div className="mx-auto max-w-2xl text-center">
        <span className="inline-flex rounded-full border bg-muted/60 px-3 py-1 text-xs font-medium text-muted-foreground">
          Pembayaran IDR via Xendit (QRIS · VA · e-Wallet · Kartu)
        </span>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
          Paket Harga &amp; Kuota
        </h1>
        <p className="mt-3 text-sm text-muted-foreground sm:text-base">
          Harga di bawah merupakan draft awal Fase 1. Aktivasi checkout Xendit
          idempotent dijadwalkan pada Fase 3.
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
                  Populer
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
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  ) : (
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  )}
                  <span className="text-xs leading-relaxed sm:text-sm">
                    {feat.text}
                  </span>
                </li>
              ))}
            </ul>

            <Link
              href={plan.name === "Free" ? "/" : "/chat/demo"}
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
          Akses Model Netral per Paket
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Validasi akses model dan Export ZIP selalu ditegakkan di server (HTTP
          403 jika melanggar hak paket).
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-sm">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th className="py-2.5 pr-4 font-medium">Alias Model</th>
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
                      <Check className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <Lock className="h-4 w-4 text-muted-foreground" />
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {m.allowedPlans.includes("pro") ? (
                      <Check className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <Lock className="h-4 w-4 text-muted-foreground" />
                    )}
                  </td>
                  <td className="py-3 pl-4">
                    {m.allowedPlans.includes("team") ? (
                      <Check className="h-4 w-4 text-emerald-600" />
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
        <p className="font-medium text-foreground">Top-Up Kredit (Xendit)</p>
        <p className="mt-1">
          Mulai dari <strong>Rp 50.000</strong> via QRIS, Virtual Account, atau
          e-Wallet. Saldo kredit top-up berlaku 12 bulan sejak pembelian dan
          dipotong dengan urutan FIFO: daily_grant &rarr; monthly_grant/rollover
          (65 hari) &rarr; purchased.
        </p>
      </section>
    </main>
  );
}

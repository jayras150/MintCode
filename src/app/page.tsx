import { PromptComposer } from "@/components/prompt-composer";
import { FRAMEWORKS } from "@/lib/frameworks";
import { Code2, Layers, ShieldCheck, Smartphone } from "lucide-react";

const HIGHLIGHTS = [
  {
    icon: Layers,
    title: "6 Starter Template Siap Pakai",
    description:
      "Snapshot v0 untuk Next.js, React + Vite, Vue 3, SvelteKit, HTML Vanilla, dan Expo (React Native).",
  },
  {
    icon: Smartphone,
    title: "Web & Mobile (Android/iOS)",
    description:
      "Bangun aplikasi mobile Expo dengan pratinjau device frame langsung di browser.",
  },
  {
    icon: Code2,
    title: "Preview Live & Code Viewer",
    description:
      "Pantau perubahan file real-time, edit kode manual, pulihkan versi, dan deploy 1-klik.",
  },
  {
    icon: ShieldCheck,
    title: "Keamanan & Privasi Terjaga",
    description:
      "Sandbox terisolasi, variabel .env terenkripsi tanpa membocorkan secret ke prompt AI.",
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto max-w-5xl px-4 pb-20 pt-14 sm:px-6 sm:pt-20">
      <section className="mx-auto max-w-3xl text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border bg-muted/60 px-3 py-1 text-xs font-medium text-muted-foreground">
          <span>AI Full-Stack Web &amp; Mobile Builder</span>
          <span aria-hidden="true">·</span>
          <span>6 Framework</span>
        </div>

        <h1 className="text-balance text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Ubah ide menjadi aplikasi web &amp; mobile siap jalan.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-sm text-muted-foreground sm:text-base">
          Tulis prompt dalam bahasa Anda, pilih framework di bawah kotak input,
          lalu tinjau hasil preview live, kode sumber, dan riwayat versi dalam
          satu workspace terpadu.
        </p>

        <div className="mt-8 text-left">
          <PromptComposer initialPlan="free" />
        </div>
      </section>

      <section className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {HIGHLIGHTS.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="rounded-xl border bg-card p-5 shadow-sm"
            >
              <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-foreground">
                <Icon className="h-4 w-4" />
              </div>
              <h2 className="text-sm font-semibold text-foreground">
                {item.title}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                {item.description}
              </p>
            </div>
          );
        })}
      </section>

      <section className="mt-14 rounded-2xl border bg-muted/30 p-6">
        <h2 className="text-sm font-semibold text-foreground">
          Starter Template Bawaan (Pre-bundled Snapshot v0)
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FRAMEWORKS.map((fw) => (
            <div
              key={fw.id}
              className="rounded-xl border bg-background p-4 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-foreground">
                  {fw.shortLabel}
                </span>
                {fw.badge && (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                    {fw.badge}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                {fw.description}
              </p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

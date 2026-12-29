import { PromptComposer } from "@/components/prompt-composer";
import { FRAMEWORKS } from "@/lib/frameworks";
import { Code2, Layers, ShieldCheck, Smartphone } from "lucide-react";

const HIGHLIGHTS = [
  {
    icon: Layers,
    title: "6 Ready-to-Use Starters",
    description:
      "Pre-bundled starter snapshots for Next.js, React + Vite, Vue 3, SvelteKit, Vanilla HTML, and Expo (React Native).",
  },
  {
    icon: Smartphone,
    title: "Web & Mobile (Android/iOS)",
    description:
      "Build Expo mobile apps with an interactive device frame preview directly in your browser.",
  },
  {
    icon: Code2,
    title: "Live Preview & Code Viewer",
    description:
      "Track real-time file patches, edit code manually, restore snapshots, and deploy in one click.",
  },
  {
    icon: ShieldCheck,
    title: "Built-In Security & Privacy",
    description:
      "Isolated sandbox previews and encrypted .env variables — secrets are never leaked into AI prompts.",
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto max-w-5xl px-4 pb-20 pt-14 sm:px-6 sm:pt-20">
      <section className="mx-auto max-w-3xl text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border bg-muted/60 px-3 py-1 text-xs font-medium text-muted-foreground">
          <span>AI Full-Stack Web &amp; Mobile Builder</span>
          <span aria-hidden="true">·</span>
          <span>6 Frameworks</span>
        </div>

        <h1 className="text-balance text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Turn ideas into production-ready web &amp; mobile apps.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-sm text-muted-foreground sm:text-base">
          Write a prompt, pick your framework below the composer, and inspect
          live previews, source code, and version history in one unified
          workspace.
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
          Included Starter Templates (Pre-bundled v0 Snapshots)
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

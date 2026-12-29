import { TemplatesGallery } from "@/components/templates-gallery";

export default function TemplatesPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          Template Gallery
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Ship faster with ready-made templates across 6 web frameworks and Expo
          (Android/iOS). Click <strong>Use / Fork</strong> to open any template
          in the workspace.
        </p>
      </div>

      <div className="mt-8">
        <TemplatesGallery />
      </div>
    </main>
  );
}

import { TemplatesGallery } from "@/components/templates-gallery";

export default function TemplatesPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          Galeri Template
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Mulai lebih cepat dari template siap pakai lintas 6 framework web dan
          Expo (Android/iOS). Klik <strong>Gunakan / Fork</strong> untuk
          membukanya di workspace.
        </p>
      </div>

      <div className="mt-8">
        <TemplatesGallery />
      </div>
    </main>
  );
}

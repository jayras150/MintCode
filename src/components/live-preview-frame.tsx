"use client";

import { useEffect, useMemo } from "react";
import type { FrameworkId, StarterFile } from "@/lib/frameworks";

interface LivePreviewFrameProps {
  frameworkId: FrameworkId;
  files: StarterFile[];
  refreshKey: number;
  onRuntimeError?: (message: string) => void;
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * Membangun dokumen HTML terisolasi untuk `iframe` sandbox preview (`srcDoc`).
 * - Untuk `html_vanilla` (atau proyek yang punya `index.html`): render langsung HTML + CSS + JS.
 * - Untuk framework berbasis komponen (Next.js / React / Vue / SvelteKit / Expo):
 *   tampilkan preview terstruktur file aktif & kode sumber dengan error trap postMessage.
 */
function buildPreviewSrcDoc(
  frameworkId: FrameworkId,
  files: StarterFile[]
): string {
  const errorTrapScript = `<script>
    window.addEventListener('error', function(e) {
      window.parent.postMessage({ type: 'MINTCODE_PREVIEW_ERROR', message: e.message || 'Runtime error' }, '*');
    });
    window.addEventListener('unhandledrejection', function(e) {
      var msg = (e.reason && e.reason.message) ? e.reason.message : String(e.reason || 'Unhandled rejection');
      window.parent.postMessage({ type: 'MINTCODE_PREVIEW_ERROR', message: msg }, '*');
    });
  </script>`;

  const indexHtml = files.find((f) => f.path === "index.html");
  if (indexHtml) {
    const cssFile = files.find(
      (f) => f.path === "styles.css" || f.path.endsWith(".css")
    );
    const jsFile = files.find(
      (f) => f.path === "app.js" || f.path === "src/main.js"
    );

    let html = indexHtml.content;
    if (cssFile) {
      const styleTag = `<style>\n${cssFile.content}\n</style>`;
      html = html.includes("</head>")
        ? html.replace("</head>", `${styleTag}\n${errorTrapScript}\n</head>`)
        : `${styleTag}\n${errorTrapScript}\n${html}`;
    } else {
      html = html.includes("</head>")
        ? html.replace("</head>", `${errorTrapScript}\n</head>`)
        : `${errorTrapScript}\n${html}`;
    }

    if (jsFile) {
      const scriptTag = `<script>\n${jsFile.content}\n</script>`;
      html = html.includes("</body>")
        ? html.replace("</body>", `${scriptTag}\n</body>`)
        : `${html}\n${scriptTag}`;
    }
    return html;
  }

  // Fallback interaktif & informatif untuk framework JSX/Vue/Svelte/Expo sebelum bundler Sandpack aktif
  const entryFile =
    files.find((f) => f.path.endsWith("page.tsx")) ??
    files.find((f) => f.path.endsWith("App.tsx")) ??
    files.find((f) => f.path.endsWith("App.vue")) ??
    files.find((f) => f.path.endsWith("+page.svelte")) ??
    files.find((f) => f.path.endsWith("index.tsx")) ??
    files[0];

  const isExpo = frameworkId === "expo_rn";
  const fileBadges = files
    .map(
      (f) =>
        `<span style="display:inline-block;padding:4px 8px;border-radius:999px;background:#f1f5f9;color:#334155;font-size:11px;font-family:monospace;">${escapeHtml(f.path)}</span>`
    )
    .join(" ");

  return `<!DOCTYPE html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    ${errorTrapScript}
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; margin: 0; background: ${isExpo ? "#f8fafc" : "#ffffff"}; color: #0f172a; padding: 20px; }
      .card { border: 1px solid #e2e8f0; border-radius: 14px; padding: 18px; background: #fff; box-shadow: 0 1px 2px rgba(15,23,42,.04); }
      h1 { margin: 0 0 6px; font-size: 16px; }
      p { margin: 0 0 12px; font-size: 12px; color: #475569; line-height: 1.5; }
      .files { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
      pre { margin: 0; padding: 12px; border-radius: 10px; background: #0f172a; color: #e2e8f0; font-size: 11px; overflow: auto; max-height: 360px; line-height: 1.5; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>${isExpo ? "Expo Mobile Frame (Android & iOS)" : `Live Sandbox Preview (${escapeHtml(frameworkId)})`}</h1>
      <p>Snapshot aktif memuat <strong>${files.length} file</strong>. Untuk mode interaktif penuh tanpa bundler, pilih framework <strong>HTML + Vanilla JS</strong> — sedangkan proyek komponen modern siap diekspor / di-bundle dengan Sandpack.</p>
      <div class="files">${fileBadges}</div>
      <pre><code>${escapeHtml(entryFile?.content ?? "")}</code></pre>
    </div>
  </body>
</html>`;
}

export function LivePreviewFrame({
  frameworkId,
  files,
  refreshKey,
  onRuntimeError,
}: LivePreviewFrameProps) {
  const srcDoc = useMemo(
    () => buildPreviewSrcDoc(frameworkId, files),
    [frameworkId, files]
  );

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      const data = event.data as { type?: string; message?: string } | null;
      if (data && data.type === "MINTCODE_PREVIEW_ERROR" && data.message) {
        onRuntimeError?.(data.message);
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [onRuntimeError]);

  return (
    <iframe
      key={`${frameworkId}-${refreshKey}`}
      title="MintCode Live Preview Sandbox"
      srcDoc={srcDoc}
      sandbox="allow-scripts allow-forms"
      className="h-full w-full border-0 bg-white"
    />
  );
}

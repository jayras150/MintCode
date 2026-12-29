"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUp,
  ChevronDown,
  Lock,
  Smartphone,
  Globe,
  Sparkles,
  Paperclip,
  Square,
} from "lucide-react";
import {
  DEFAULT_FRAMEWORK_ID,
  FRAMEWORKS,
  isValidFrameworkId,
  type FrameworkId,
} from "@/lib/frameworks";
import {
  PUBLIC_MODEL_ALIASES,
  type ModelTierAlias,
  type PlanTier,
} from "@/lib/models";
import { cn } from "@/lib/utils";

const DRAFT_STORAGE_KEY = "mintcode_guest_draft_v1";
const DRAFT_TTL_MS = 24 * 60 * 60 * 1000; // 24 jam

interface GuestDraft {
  prompt: string;
  frameworkId: FrameworkId;
  modelTier: ModelTierAlias;
  savedAt: number;
}

const STARTER_CHIPS: Array<{
  label: string;
  prompt: string;
  frameworkId: FrameworkId;
}> = [
  {
    label: "Dashboard Analitik SaaS",
    prompt:
      "Buat dashboard analitik SaaS modern dengan sidebar, kartu KPI pendapatan, grafik tren bulanan, tabel transaksi terbaru, dan dukungan dark mode.",
    frameworkId: "nextjs",
  },
  {
    label: "Halaman Login Modern",
    prompt:
      "Buat halaman login modern dengan validasi email, toggle lihat password, tombol OAuth Google & GitHub, serta mode gelap.",
    frameworkId: "nextjs",
  },
  {
    label: "Aplikasi Kasir Mobile (Expo)",
    prompt:
      "Buat aplikasi kasir POS mobile dengan daftar produk, keranjang belanja, ringkasan pembayaran QRIS, dan navigasi tab bawah menggunakan Expo React Native.",
    frameworkId: "expo_rn",
  },
  {
    label: "Landing Page Produk",
    prompt:
      "Buat landing page produk teknologi yang responsif dengan hero section tajam, grid fitur, tabel harga IDR, dan FAQ interaktif.",
    frameworkId: "html_vanilla",
  },
];

interface PromptComposerProps {
  initialPlan?: PlanTier;
  initialFrameworkId?: FrameworkId;
  compact?: boolean;
  isStreaming?: boolean;
  onStop?: () => void;
  onSubmitPrompt?: (payload: {
    prompt: string;
    frameworkId: FrameworkId;
    modelTier: ModelTierAlias;
  }) => void;
}

export function PromptComposer({
  initialPlan = "free",
  initialFrameworkId = DEFAULT_FRAMEWORK_ID,
  compact = false,
  isStreaming = false,
  onStop,
  onSubmitPrompt,
}: PromptComposerProps) {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [frameworkId, setFrameworkId] =
    useState<FrameworkId>(initialFrameworkId);
  const [modelTier, setModelTier] = useState<ModelTierAlias>("mini");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [restoredNotice, setRestoredNotice] = useState(false);

  // Sync jika framework berubah dari luar (misal dari WorkspaceWorkbench)
  useEffect(() => {
    setFrameworkId(initialFrameworkId);
  }, [initialFrameworkId]);

  // Guest Draft Persistence: pulihkan prompt + framework_id dari sessionStorage (TTL 24 jam)
  useEffect(() => {
    if (compact) return;
    try {
      const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<GuestDraft>;
      if (
        typeof parsed.savedAt === "number" &&
        Date.now() - parsed.savedAt > DRAFT_TTL_MS
      ) {
        window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
        return;
      }
      if (typeof parsed.prompt === "string" && parsed.prompt.trim().length > 0) {
        setPrompt(parsed.prompt);
        setRestoredNotice(true);
      }
      if (
        typeof parsed.frameworkId === "string" &&
        isValidFrameworkId(parsed.frameworkId)
      ) {
        setFrameworkId(parsed.frameworkId);
      }
      if (
        parsed.modelTier === "mini" ||
        parsed.modelTier === "pro" ||
        parsed.modelTier === "max" ||
        parsed.modelTier === "max-fast"
      ) {
        setModelTier(parsed.modelTier);
      }
    } catch {
      // Abaikan jika sessionStorage tidak tersedia
    }
  }, [compact]);

  // Simpan draft otomatis hanya pada halaman utama
  useEffect(() => {
    if (compact) return;
    try {
      if (prompt.trim().length === 0) {
        window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
        return;
      }
      const draft: GuestDraft = {
        prompt,
        frameworkId,
        modelTier,
        savedAt: Date.now(),
      };
      window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Abaikan
    }
  }, [compact, prompt, frameworkId, modelTier]);

  const activeFramework =
    FRAMEWORKS.find((fw) => fw.id === frameworkId) ?? FRAMEWORKS[0]!;
  const activeModel =
    PUBLIC_MODEL_ALIASES.find((m) => m.slug === modelTier) ??
    PUBLIC_MODEL_ALIASES[0]!;
  const isModelLocked = !activeModel.allowedPlans.includes(initialPlan);

  function handleSubmit() {
    if (isStreaming) return;
    const trimmed = prompt.trim();
    if (trimmed.length === 0) {
      setErrorMsg("Tulis deskripsi aplikasi terlebih dahulu.");
      return;
    }
    if (trimmed.length > 16000) {
      setErrorMsg("Panjang prompt maksimal 16.000 karakter.");
      return;
    }
    if (isModelLocked) {
      setErrorMsg(
        `Model "${activeModel.displayName}" memerlukan paket ${activeModel.badge ?? "berbayar"}. Pilih Builder Fast atau upgrade paket.`
      );
      return;
    }

    setErrorMsg(null);
    if (onSubmitPrompt) {
      onSubmitPrompt({ prompt: trimmed, frameworkId, modelTier });
      setPrompt("");
      return;
    }

    const params = new URLSearchParams({
      framework: frameworkId,
      model: modelTier,
    });
    router.push(`/chat/demo?${params.toString()}`);
  }

  return (
    <div className="w-full">
      <div className="rounded-2xl border bg-card shadow-sm transition-shadow focus-within:border-foreground/30 focus-within:shadow-md">
        <textarea
          value={prompt}
          onChange={(e) => {
            setPrompt(e.target.value);
            if (errorMsg) setErrorMsg(null);
          }}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              handleSubmit();
            }
          }}
          placeholder="Deskripsikan aplikasi web atau mobile yang ingin Anda bangun..."
          rows={compact ? 2 : 4}
          maxLength={16000}
          disabled={isStreaming}
          className="w-full resize-none bg-transparent px-4 pt-4 pb-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none disabled:opacity-60 sm:text-base"
          aria-label="Prompt aplikasi"
        />

        {/* Baris aksi bawah di dalam kotak prompt */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              title="Lampirkan gambar atau dokumen (maks. 5 file, 10 MB/file)"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border bg-background px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Paperclip className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Lampiran</span>
            </button>

            <div className="relative flex items-center">
              <Sparkles className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <select
                value={modelTier}
                onChange={(e) => setModelTier(e.target.value as ModelTierAlias)}
                aria-label="Pilih model AI"
                disabled={isStreaming}
                className="h-8 appearance-none rounded-lg border bg-background pl-8 pr-7 text-xs font-medium text-foreground transition-colors hover:bg-muted focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
              >
                {PUBLIC_MODEL_ALIASES.map((m) => {
                  const locked = !m.allowedPlans.includes(initialPlan);
                  return (
                    <option key={m.slug} value={m.slug}>
                      {m.displayName} {locked ? `(${m.badge ?? "Pro"})` : ""}
                    </option>
                  );
                })}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-muted-foreground" />
            </div>

            {isModelLocked && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                <Lock className="h-3 w-3" />
                Paket {activeModel.badge}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!compact && (
              <span className="hidden text-[11px] text-muted-foreground sm:inline">
                {prompt.length.toLocaleString("id-ID")}/16.000
              </span>
            )}
            {isStreaming && onStop ? (
              <button
                type="button"
                onClick={onStop}
                aria-label="Hentikan generasi"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-destructive px-2.5 text-xs font-medium text-destructive-foreground transition-opacity hover:opacity-90"
              >
                <Square className="h-3 w-3 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                aria-label="Kirim prompt"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Dropdown pemilih Framework JS tepat di bawah kotak prompt utama */}
      <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor={compact ? "framework-select-ws" : "framework-select"}
            className="text-xs font-medium text-muted-foreground"
          >
            Framework:
          </label>
          <div className="relative flex items-center">
            {activeFramework.targetPlatform === "mobile_expo" ? (
              <Smartphone className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
            ) : (
              <Globe className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
            )}
            <select
              id={compact ? "framework-select-ws" : "framework-select"}
              value={frameworkId}
              disabled={isStreaming}
              onChange={(e) => setFrameworkId(e.target.value as FrameworkId)}
              className="h-8 appearance-none rounded-lg border bg-background pl-8 pr-8 text-xs font-medium text-foreground shadow-sm transition-colors hover:bg-muted focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
            >
              {FRAMEWORKS.map((fw) => (
                <option key={fw.id} value={fw.id}>
                  {fw.shortLabel}
                  {fw.badge ? ` · ${fw.badge}` : ""}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-muted-foreground" />
          </div>
          {!compact && (
            <span className="text-xs text-muted-foreground">
              {activeFramework.description}
            </span>
          )}
        </div>

        {restoredNotice && !compact && (
          <span className="text-xs text-muted-foreground">
            Draft sebelumnya dipulihkan.
          </span>
        )}
      </div>

      {errorMsg && (
        <p className="mt-2 text-xs font-medium text-destructive" role="alert">
          {errorMsg}
        </p>
      )}

      {!compact && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {STARTER_CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => {
                setPrompt(chip.prompt);
                setFrameworkId(chip.frameworkId);
                setErrorMsg(null);
              }}
              className={cn(
                "rounded-full border bg-background px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:bg-muted hover:text-foreground"
              )}
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

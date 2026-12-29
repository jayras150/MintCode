"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Download,
  Eye,
  FileCode2,
  Loader2,
  Lock,
  Monitor,
  Rocket,
  RotateCcw,
  Smartphone,
  Tablet,
  Wrench,
} from "lucide-react";
import { LivePreviewFrame } from "@/components/live-preview-frame";
import { PromptComposer } from "@/components/prompt-composer";
import {
  getFrameworkConfig,
  getFrameworkStarterSnapshot,
  type FrameworkId,
  type StarterFile,
} from "@/lib/frameworks";
import { canExportZip, type ModelTierAlias, type PlanTier } from "@/lib/models";
import { cn } from "@/lib/utils";

interface WorkspaceWorkbenchProps {
  chatId: string;
  initialFrameworkId: FrameworkId;
  initialPlan?: PlanTier;
}

type WorkbenchTab = "preview" | "code";
type ViewportMode = "desktop" | "tablet" | "mobile";

interface TimelineStep {
  id: string;
  label: string;
  detail: string;
  status: "done" | "streaming" | "error";
}

interface SsePayload {
  message?: string;
  delta?: string;
  toolName?: string;
  action?: string;
  path?: string;
  summary?: string;
  files?: StarterFile[];
  version?: number;
  status?: string;
  error?: { code?: string; message?: string };
}

export function WorkspaceWorkbench({
  chatId,
  initialFrameworkId,
  initialPlan = "free",
}: WorkspaceWorkbenchProps) {
  const [frameworkId, setFrameworkId] =
    useState<FrameworkId>(initialFrameworkId);
  const [files, setFiles] = useState<StarterFile[]>(() =>
    getFrameworkStarterSnapshot(initialFrameworkId)
  );
  const [version, setVersion] = useState(0);
  const [activeTab, setActiveTab] = useState<WorkbenchTab>("preview");
  const [viewport, setViewport] = useState<ViewportMode>(
    initialFrameworkId === "expo_rn" ? "mobile" : "desktop"
  );
  const [mobilePanel, setMobilePanel] = useState<"chat" | "workbench">(
    "workbench"
  );
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isFixing, setIsFixing] = useState(false);
  const [fixAttempts, setFixAttempts] = useState(0);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeModelTier, setActiveModelTier] = useState<ModelTierAlias>("mini");
  const [timeline, setTimeline] = useState<TimelineStep[]>([
    {
      id: "step-init",
      label: "Loaded starter snapshot v0",
      detail: `Initial ${getFrameworkConfig(initialFrameworkId).shortLabel} structure is ready.`,
      status: "done",
    },
  ]);

  const abortRef = useRef<AbortController | null>(null);

  const framework = getFrameworkConfig(frameworkId);
  const activeFile = files[selectedFileIndex] ?? files[0];
  const exportAllowed = canExportZip(initialPlan);
  const isMobileExpo = framework.targetPlatform === "mobile_expo";

  const appendOrUpdateStep = useCallback((step: TimelineStep) => {
    setTimeline((prev) => {
      const idx = prev.findIndex((s) => s.id === step.id);
      if (idx === -1) return [...prev, step];
      const next = [...prev];
      next[idx] = step;
      return next;
    });
  }, []);

  const handleStopStreaming = useCallback(async () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);

    try {
      await fetch(`/api/v1/chats/${encodeURIComponent(chatId)}/stop`, {
        method: "POST",
      });
    } catch {
      // Ignore network error during stop request
    }

    appendOrUpdateStep({
      id: `stop-${Date.now()}`,
      label: "Generation stopped",
      detail: "Chat status set to cancelled. Previous files remain intact.",
      status: "done",
    });
    setNotice("Streaming stopped by user.");
  }, [appendOrUpdateStep, chatId]);

  const handlePromptSubmit = useCallback(
    async (payload: {
      prompt: string;
      frameworkId: FrameworkId;
      modelTier: ModelTierAlias;
    }) => {
      setActiveModelTier(payload.modelTier);
      setPreviewError(null);
      setFixAttempts(0);

      let activeFiles = files;
      if (payload.frameworkId !== frameworkId) {
        setFrameworkId(payload.frameworkId);
        activeFiles = getFrameworkStarterSnapshot(payload.frameworkId);
        setFiles(activeFiles);
        setSelectedFileIndex(0);
        if (payload.frameworkId === "expo_rn") {
          setViewport("mobile");
        }
      }

      const streamId = `stream-${Date.now()}`;
      appendOrUpdateStep({
        id: `user-${streamId}`,
        label: "Prompt sent",
        detail:
          payload.prompt.length > 120
            ? `${payload.prompt.slice(0, 120)}...`
            : payload.prompt,
        status: "done",
      });
      appendOrUpdateStep({
        id: streamId,
        label: "Contacting AI Builder...",
        detail: "Waiting for SSE streaming events.",
        status: "streaming",
      });

      const controller = new AbortController();
      abortRef.current = controller;
      setIsStreaming(true);
      setNotice(null);

      let accumulatedText = "";

      try {
        const res = await fetch(
          `/api/v1/chats/${encodeURIComponent(chatId)}/messages`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              prompt: payload.prompt,
              frameworkId: payload.frameworkId,
              modelTier: payload.modelTier,
              currentVersion: version,
              files: activeFiles,
            }),
            signal: controller.signal,
          }
        );

        if (!res.ok) {
          const errJson = (await res.json().catch(() => null)) as SsePayload | null;
          const msg =
            errJson?.error?.message ??
            `Request rejected by server (HTTP ${res.status}).`;
          appendOrUpdateStep({
            id: streamId,
            label: `Failed (${errJson?.error?.code ?? res.status})`,
            detail: msg,
            status: "error",
          });
          setNotice(msg);
          return;
        }

        if (!res.body) {
          throw new Error("Empty stream response from server.");
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const blocks = buffer.split("\n\n");
          buffer = blocks.pop() ?? "";

          for (const block of blocks) {
            const lines = block.split("\n");
            let eventName = "message";
            let dataLine = "";
            for (const line of lines) {
              if (line.startsWith("event:")) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith("data:")) {
                dataLine += line.slice(5).trim();
              }
            }
            if (!dataLine) continue;

            let data: SsePayload;
            try {
              data = JSON.parse(dataLine) as SsePayload;
            } catch {
              continue;
            }

            if (eventName === "plan") {
              appendOrUpdateStep({
                id: streamId,
                label: "AI Plan",
                detail: data.message ?? "Structuring application code...",
                status: "streaming",
              });
            } else if (eventName === "text_delta" && data.delta) {
              accumulatedText += data.delta;
              appendOrUpdateStep({
                id: streamId,
                label: "Writing response & code...",
                detail:
                  accumulatedText.length > 220
                    ? `${accumulatedText.slice(-220)}`
                    : accumulatedText,
                status: "streaming",
              });
            } else if (eventName === "file_patch") {
              appendOrUpdateStep({
                id: `patch-${Date.now()}-${data.path ?? Math.random()}`,
                label: `Patch: ${data.path ?? data.action ?? "file"}`,
                detail: data.summary ?? "File updated.",
                status: "done",
              });
            } else if (eventName === "preview_ready" && Array.isArray(data.files)) {
              setFiles(data.files);
              setVersion((v) =>
                typeof data.version === "number" ? data.version : v + 1
              );
              setRefreshKey((k) => k + 1);
            } else if (eventName === "error") {
              const msg =
                data.message ?? data.error?.message ?? "Error during AI stream.";
              appendOrUpdateStep({
                id: streamId,
                label: "Generation error",
                detail: msg,
                status: "error",
              });
              setNotice(msg);
            } else if (eventName === "done") {
              appendOrUpdateStep({
                id: streamId,
                label:
                  data.status === "cancelled"
                    ? "Generation cancelled"
                    : "Completed",
                detail:
                  accumulatedText.trim().length > 0
                    ? accumulatedText.slice(0, 260)
                    : `Status: ${data.status ?? "completed"}.`,
                status: data.status === "error" ? "error" : "done",
              });
            }
          }
        }
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }
        const msg =
          err instanceof Error ? err.message : "Streaming connection lost.";
        appendOrUpdateStep({
          id: streamId,
          label: "Connection lost",
          detail: msg,
          status: "error",
        });
        setNotice(msg);
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setIsStreaming(false);
      }
    },
    [appendOrUpdateStep, chatId, files, frameworkId, version]
  );

  const handleFixWithAi = useCallback(async () => {
    if (!previewError || isFixing || isStreaming) return;
    const nextAttempt = fixAttempts + 1;
    if (nextAttempt > 3) {
      setNotice(
        "Maximum of 3 Fix with AI attempts reached. Review the error manually in the Code tab."
      );
      return;
    }

    setIsFixing(true);
    setFixAttempts(nextAttempt);
    const stepId = `fix-${Date.now()}`;
    appendOrUpdateStep({
      id: stepId,
      label: `Fix with AI (${nextAttempt}/3)`,
      detail: previewError,
      status: "streaming",
    });

    try {
      const res = await fetch(
        `/api/v1/projects/${encodeURIComponent(chatId)}/fix`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            errorLog: previewError,
            attemptIndex: nextAttempt,
            frameworkId,
            modelTier: activeModelTier,
            currentVersion: version,
            files,
          }),
        }
      );

      const data = (await res.json().catch(() => null)) as
        | (SsePayload & { summary?: string })
        | null;

      if (!res.ok) {
        const msg =
          data?.error?.message ?? `Auto-Fix failed (HTTP ${res.status}).`;
        appendOrUpdateStep({
          id: stepId,
          label: `Fix with AI failed (${nextAttempt}/3)`,
          detail: msg,
          status: "error",
        });
        setNotice(msg);
        return;
      }

      if (Array.isArray(data?.files)) {
        setFiles(data.files);
        setVersion((v) => v + 1);
        setRefreshKey((k) => k + 1);
      }
      setPreviewError(null);
      appendOrUpdateStep({
        id: stepId,
        label: `Fix applied (${nextAttempt}/3)`,
        detail: data?.summary || "Fix patch applied to preview.",
        status: "done",
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to reach Auto-Fix endpoint.";
      appendOrUpdateStep({
        id: stepId,
        label: "Fix with AI error",
        detail: msg,
        status: "error",
      });
      setNotice(msg);
    } finally {
      setIsFixing(false);
    }
  }, [
    activeModelTier,
    appendOrUpdateStep,
    chatId,
    files,
    fixAttempts,
    frameworkId,
    isFixing,
    isStreaming,
    previewError,
    version,
  ]);

  function handleCodeChange(newContent: string) {
    setFiles((prev) =>
      prev.map((file, idx) =>
        idx === selectedFileIndex ? { ...file, content: newContent } : file
      )
    );
  }

  async function handleExportZipClick() {
    if (!exportAllowed) {
      setNotice(
        "ZIP Export is locked on the Free plan (HTTP 403 PLAN_LOCKED). Upgrade to Pro or Team to download source code."
      );
      return;
    }
    window.location.href = `/api/v1/projects/${encodeURIComponent(chatId)}/export-zip?framework=${encodeURIComponent(frameworkId)}`;
  }

  function handleDeployClick() {
    setNotice(
      "Connect your Vercel account to enable 1-click deployments (OAuth callback & status polling APIs are ready)."
    );
  }

  const fileCountLabel = useMemo(() => `Code (${files.length})`, [files.length]);

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col overflow-hidden bg-background">
      {/* Workspace Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2 sm:px-4">
        <div className="flex items-center gap-2 text-xs sm:text-sm">
          <span className="font-semibold text-foreground">
            Workspace #{chatId}
          </span>
          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            {framework.shortLabel}
          </span>
          <span className="hidden rounded-full border px-2 py-0.5 text-[11px] text-muted-foreground sm:inline">
            v{version}
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-lg border p-0.5 lg:hidden">
          <button
            type="button"
            onClick={() => setMobilePanel("chat")}
            className={cn(
              "rounded-md px-2.5 py-1 text-xs font-medium",
              mobilePanel === "chat"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground"
            )}
          >
            Chat
          </button>
          <button
            type="button"
            onClick={() => setMobilePanel("workbench")}
            className={cn(
              "rounded-md px-2.5 py-1 text-xs font-medium",
              mobilePanel === "workbench"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground"
            )}
          >
            Workbench
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportZipClick}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors",
              exportAllowed
                ? "bg-background text-foreground hover:bg-muted"
                : "border-amber-500/40 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 dark:text-amber-300"
            )}
            title={
              exportAllowed
                ? "Download source code ZIP with .env.example"
                : "Pro/Team feature — locked on Free plan"
            }
          >
            {exportAllowed ? (
              <Download className="h-3.5 w-3.5" />
            ) : (
              <Lock className="h-3.5 w-3.5" />
            )}
            <span>Export ZIP</span>
            {!exportAllowed && (
              <span className="hidden rounded bg-amber-500/20 px-1 py-0.2 text-[10px] sm:inline">
                Pro
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleDeployClick}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            <Rocket className="h-3.5 w-3.5" />
            <span>Deploy to Vercel</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between gap-2 border-b bg-muted/60 px-4 py-1.5 text-xs text-foreground">
          <span className="truncate">{notice}</span>
          <div className="flex shrink-0 items-center gap-3">
            {!exportAllowed && notice.includes("403") && (
              <Link
                href="/pricing"
                className="font-medium underline underline-offset-2"
              >
                View Plans
              </Link>
            )}
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-muted-foreground hover:text-foreground"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Desktop Split View */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[380px_1fr] xl:grid-cols-[420px_1fr]">
        {/* Left Panel: AgentTimeline + PromptComposer */}
        <aside
          className={cn(
            "flex min-h-0 flex-col border-r bg-card",
            mobilePanel === "workbench" ? "hidden lg:flex" : "flex"
          )}
        >
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Agent Timeline
            </h2>

            {timeline.map((step) => (
              <div
                key={step.id}
                className="flex items-start gap-2.5 rounded-xl border bg-background p-3"
              >
                {step.status === "streaming" ? (
                  <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-primary" />
                ) : step.status === "error" ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-medium text-foreground">
                    {step.label}
                  </p>
                  <p className="mt-0.5 break-words text-[11px] leading-relaxed text-muted-foreground">
                    {step.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="border-t bg-background p-3">
            <PromptComposer
              compact
              initialPlan={initialPlan}
              initialFrameworkId={frameworkId}
              isStreaming={isStreaming}
              onStop={handleStopStreaming}
              onSubmitPrompt={handlePromptSubmit}
            />
          </div>
        </aside>

        {/* Right Panel: Live Preview & Editable Code Viewer */}
        <section
          className={cn(
            "flex min-h-0 flex-col bg-muted/20",
            mobilePanel === "chat" ? "hidden lg:flex" : "flex"
          )}
        >
          <div className="flex items-center justify-between border-b bg-background px-3 py-1.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setActiveTab("preview")}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors",
                  activeTab === "preview"
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Preview</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("code")}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors",
                  activeTab === "code"
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Code2 className="h-3.5 w-3.5" />
                <span>{fileCountLabel}</span>
              </button>
            </div>

            {activeTab === "preview" && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setViewport("desktop")}
                  aria-label="Desktop viewport"
                  className={cn(
                    "inline-flex h-7 w-7 items-center justify-center rounded-md",
                    viewport === "desktop"
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Monitor className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewport("tablet")}
                  aria-label="Tablet viewport"
                  className={cn(
                    "inline-flex h-7 w-7 items-center justify-center rounded-md",
                    viewport === "tablet"
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Tablet className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewport("mobile")}
                  aria-label="Mobile viewport"
                  className={cn(
                    "inline-flex h-7 w-7 items-center justify-center rounded-md",
                    viewport === "mobile"
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewError(null);
                    setRefreshKey((k) => k + 1);
                  }}
                  aria-label="Refresh preview"
                  className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Runtime error banner + Fix with AI button (max 3 attempts) */}
          {activeTab === "preview" && previewError && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-destructive/30 bg-destructive/10 px-4 py-2 text-xs text-destructive">
              <div className="flex min-w-0 items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span className="truncate font-mono">{previewError}</span>
              </div>
              <button
                type="button"
                disabled={isFixing || fixAttempts >= 3}
                onClick={handleFixWithAi}
                className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md bg-destructive px-2.5 text-xs font-medium text-destructive-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {isFixing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wrench className="h-3.5 w-3.5" />
                )}
                <span>Fix with AI ({fixAttempts}/3)</span>
              </button>
            </div>
          )}

          {activeTab === "preview" ? (
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-4 sm:p-6">
              {isMobileExpo || viewport === "mobile" ? (
                <div className="flex h-[580px] w-[320px] flex-col overflow-hidden rounded-[2.25rem] border-[8px] border-slate-900 bg-white shadow-xl dark:border-slate-700">
                  <div className="flex h-6 items-center justify-center bg-slate-900 dark:bg-slate-700">
                    <span className="h-3 w-16 rounded-full bg-slate-800/80" />
                  </div>
                  <div className="min-h-0 flex-1">
                    <LivePreviewFrame
                      frameworkId={frameworkId}
                      files={files}
                      refreshKey={refreshKey}
                      onRuntimeError={setPreviewError}
                    />
                  </div>
                  <div className="flex h-5 items-center justify-center bg-slate-50">
                    <span className="h-1 w-24 rounded-full bg-slate-300" />
                  </div>
                </div>
              ) : (
                <div
                  className={cn(
                    "flex h-full min-h-[380px] flex-col overflow-hidden rounded-xl border bg-background shadow-sm transition-all",
                    viewport === "tablet" ? "w-full max-w-[768px]" : "w-full"
                  )}
                >
                  <div className="flex items-center gap-2 border-b bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
                    <span className="flex gap-1">
                      <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                      <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                      <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                    </span>
                    <span className="truncate font-mono">
                      preview://sandbox/{chatId} ({framework.previewRuntime})
                    </span>
                  </div>
                  <div className="min-h-0 flex-1">
                    <LivePreviewFrame
                      frameworkId={frameworkId}
                      files={files}
                      refreshKey={refreshKey}
                      onRuntimeError={setPreviewError}
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[220px_1fr]">
              <div className="overflow-y-auto border-b bg-card p-2 md:border-b-0 md:border-r">
                <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Snapshot Files v{version}
                </p>
                <div className="mt-1 space-y-0.5">
                  {files.map((file, idx) => (
                    <button
                      key={file.path}
                      type="button"
                      onClick={() => setSelectedFileIndex(idx)}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left font-mono text-xs transition-colors",
                        idx === selectedFileIndex
                          ? "bg-muted font-medium text-foreground"
                          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                      )}
                    >
                      <FileCode2 className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{file.path}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex min-h-0 flex-col bg-slate-950 text-slate-100">
                <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2 font-mono text-xs text-slate-300">
                  <span>{activeFile?.path ?? "(no file selected)"}</span>
                  <span className="text-[11px] text-slate-400">
                    Editable · synced to your next prompt
                  </span>
                </div>
                <textarea
                  value={activeFile?.content ?? ""}
                  onChange={(e) => handleCodeChange(e.target.value)}
                  spellCheck={false}
                  className="min-h-0 flex-1 resize-none bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 focus:outline-none"
                  aria-label="Active file code editor"
                />
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

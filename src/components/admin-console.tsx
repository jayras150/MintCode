"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Bot,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Users,
  XCircle,
} from "lucide-react";

interface KpiData {
  totalUsers: number;
  totalProjects: number;
  openAbuseReports: number;
  activeLlmProviders: number;
  paidRevenueIdr: number;
}

interface AdminUserRow {
  id: string;
  email: string;
  name: string | null;
  planTier: string;
  platformRole: string;
  status: string;
  createdAt: string;
}

interface LlmProviderRow {
  id: string;
  name: string;
  publicSlug: string;
  displayName: string;
  protocol: string;
  baseUrl: string;
  maskedApiKey: string;
  modelId: string;
  tierAlias: string;
  allowedPlans: string[];
  priority: number;
  isActive: boolean;
}

type AdminTab = "overview" | "users" | "providers";

export function AdminConsole() {
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [kpi, setKpi] = useState<KpiData | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [providers, setProviders] = useState<LlmProviderRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<
    Record<string, { ok: boolean; label: string }>
  >({});

  const loadData = useCallback(async (tab: AdminTab) => {
    setLoading(true);
    setNotice(null);
    try {
      if (tab === "overview") {
        const res = await fetch("/api/v1/admin/overview");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { kpi: KpiData };
        setKpi(json.kpi);
      } else if (tab === "users") {
        const res = await fetch("/api/v1/admin/users");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { users: AdminUserRow[] };
        setUsers(json.users);
      } else {
        const res = await fetch("/api/v1/admin/llm-providers");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { providers: LlmProviderRow[] };
        setProviders(json.providers);
      }
    } catch (err) {
      setNotice(
        err instanceof Error ? err.message : "Failed to load admin data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData(activeTab);
  }, [activeTab, loadData]);

  async function handleTestProvider(id: string) {
    setTestingId(id);
    try {
      const res = await fetch(`/api/v1/admin/llm-providers/${id}/test`, {
        method: "POST",
      });
      const json = (await res.json()) as {
        ok?: boolean;
        latencyMs?: number;
        httpStatus?: number;
        error?: { message?: string };
      };
      setTestResults((prev) => ({
        ...prev,
        [id]: json.ok
          ? {
              ok: true,
              label: `OK (${json.httpStatus ?? 200}, ${json.latencyMs ?? 0}ms)`,
            }
          : {
              ok: false,
              label: json.error?.message ?? `Failed (${json.httpStatus ?? "err"})`,
            },
      }));
    } catch {
      setTestResults((prev) => ({
        ...prev,
        [id]: { ok: false, label: "Connection failed" },
      }));
    } finally {
      setTestingId(null);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            MintCode Internal Console
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Access restricted behind Cloudflare Zero Trust + Clerk MFA.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border p-1">
          <button
            type="button"
            onClick={() => setActiveTab("overview")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
              activeTab === "overview"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            <span>Overview</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("users")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
              activeTab === "users"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Users</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("providers")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
              activeTab === "providers"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Bot className="h-3.5 w-3.5" />
            <span>LLM Providers</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-xs text-destructive">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          <span>Loading data...</span>
        </div>
      ) : activeTab === "overview" && kpi ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: "Total Users", value: kpi.totalUsers.toLocaleString("en-US") },
            {
              label: "Total Projects",
              value: kpi.totalProjects.toLocaleString("en-US"),
            },
            {
              label: "Xendit Revenue (IDR)",
              value: `IDR ${kpi.paidRevenueIdr.toLocaleString("en-US")}`,
            },
            {
              label: "Open Abuse Reports",
              value: kpi.openAbuseReports.toLocaleString("en-US"),
            },
            {
              label: "Active LLM Providers",
              value: kpi.activeLlmProviders.toLocaleString("en-US"),
            },
          ].map((card) => (
            <div key={card.label} className="rounded-xl border bg-card p-4 shadow-sm">
              <p className="text-xs text-muted-foreground">{card.label}</p>
              <p className="mt-1.5 text-xl font-semibold text-foreground">
                {card.value}
              </p>
            </div>
          ))}
        </div>
      ) : activeTab === "users" ? (
        <div className="mt-6 overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b bg-muted/40 text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Plan</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {users.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-muted-foreground"
                  >
                    No registered users yet.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-mono">{u.email}</td>
                    <td className="px-4 py-3">{u.name ?? "-"}</td>
                    <td className="px-4 py-3 uppercase">{u.planTier}</td>
                    <td className="px-4 py-3">{u.platformRole}</td>
                    <td className="px-4 py-3">{u.status}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {providers.length === 0 ? (
            <div className="rounded-xl border border-dashed p-10 text-center text-xs text-muted-foreground">
              No providers found in <code>llm_providers</code>. Add one via{" "}
              <code>POST /api/v1/admin/llm-providers</code>.
            </div>
          ) : (
            providers.map((p) => {
              const testRes = testResults[p.id];
              return (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-4 shadow-sm"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {p.displayName}
                      </span>
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium">
                        tier: {p.tierAlias}
                      </span>
                      <span className="rounded-full border px-2 py-0.5 text-[11px] text-muted-foreground">
                        {p.protocol}
                      </span>
                    </div>
                    <p className="mt-1 truncate font-mono text-[11px] text-muted-foreground">
                      {p.baseUrl} · {p.modelId} · key: {p.maskedApiKey}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {testRes && (
                      <span
                        className={`inline-flex items-center gap-1 text-xs ${
                          testRes.ok ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"
                        }`}
                      >
                        {testRes.ok ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" />
                        )}
                        {testRes.label}
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={testingId === p.id}
                      onClick={() => void handleTestProvider(p.id)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border bg-background px-3 text-xs font-medium hover:bg-muted disabled:opacity-50"
                    >
                      {testingId === p.id && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      <span>Test Connection</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </main>
  );
}

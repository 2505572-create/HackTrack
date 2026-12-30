"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  RefreshCw,
  Archive,
  CheckCircle2,
  XCircle,
  Users,
  Flag,
  Copy,
  Database,
  Loader2,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/components/toast-provider";
import { formatDate } from "@/lib/utils";

interface AdminOverview {
  stats: {
    totalUsers: number;
    totalHackathons: number;
    archivedHackathons: number;
    pendingSubmissions: number;
    openReports: number;
    duplicatesCount: number;
  };
  submissions: Array<{
    id: string;
    title: string;
    organiserName: string;
    status: string;
    city: string | null;
    mode: string;
    registrationUrl: string;
    createdAt: string;
    submittedBy: { name: string; email: string };
  }>;
  reports: Array<{
    id: string;
    reason: string;
    details: string;
    status: string;
    createdAt: string;
    user: { name: string; email: string };
    hackathon: { id: string; slug: string; title: string; sourcePlatform: string; verified: boolean };
  }>;
  sources: Array<{
    id: string;
    name: string;
    slug: string;
    type: string;
    enabled: boolean;
    status: string;
    baseUrl: string | null;
    termsNote: string | null;
    lastSyncedAt: string | null;
    lastSyncCount: number;
    lastSyncError: string | null;
    _count: { hackathons: number };
  }>;
  syncLogs: Array<{
    id: string;
    startedAt: string;
    status: string;
    fetchedCount: number;
    createdCount: number;
    updatedCount: number;
    duplicateCount: number;
    errorMessage: string | null;
    source: { name: string };
  }>;
  users: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    createdAt: string;
    _count: { savedHackathons: number; registrations: number; submissions: number };
  }>;
  duplicates: Array<{
    hackathonA: { id: string; title: string; sourcePlatform: string; verified: boolean };
    hackathonB: { id: string; title: string; sourcePlatform: string; verified: boolean };
    score: number;
    reason: string;
  }>;
}

type AdminTab = "sources" | "submissions" | "reports" | "duplicates" | "users";

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [tab, setTab] = useState<AdminTab>("sources");
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (user?.role !== "ADMIN") { setLoading(false); return; }
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.ok) setData((await res.json()) as AdminOverview);
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    if (!authLoading) void load();
  }, [authLoading, load]);

  const runAction = async (payload: Record<string, unknown>, label: string) => {
    setSyncing(label);
    try {
      const res = await fetch("/api/admin/sources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        toast(`${label} completed!`, "success");
        void load();
      } else {
        toast(`${label} failed`, "error");
      }
    } finally {
      setSyncing(null);
    }
  };

  const reviewSubmission = async (id: string, decision: "APPROVED" | "REJECTED") => {
    const res = await fetch(`/api/admin/submissions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    if (res.ok) {
      toast(`Submission ${decision.toLowerCase()}.`, "success");
      void load();
    } else {
      const err = (await res.json()) as { error?: string };
      toast(err.error || "Action failed", "error");
    }
  };

  const resolveReport = async (id: string, status: "RESOLVED" | "DISMISSED") => {
    const res = await fetch(`/api/admin/reports/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      toast(`Report marked ${status.toLowerCase()}.`, "success");
      void load();
    }
  };

  const deleteDuplicate = async (id: string) => {
    const res = await fetch(`/api/admin/hackathons/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast("Duplicate listing removed.", "success");
      void load();
    }
  };

  const changeUserRole = async (id: string, role: string) => {
    const res = await fetch(`/api/admin/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    if (res.ok) {
      toast("User role updated.", "success");
      void load();
    } else {
      const err = (await res.json()) as { error?: string };
      toast(err.error || "Failed", "error");
    }
  };

  if (!authLoading && user?.role !== "ADMIN") {
    return (
      <AppShell>
        <div className="max-w-md mx-auto my-12 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center space-y-3">
          <ShieldCheck className="w-9 h-9 text-rose-500 mx-auto" />
          <h1 className="text-lg font-bold">Admin access required</h1>
          <p className="text-xs text-[var(--fg-muted)]">Sign in with an administrator account to manage ingestion, verification, and moderation.</p>
          <Link href="/login" className="inline-flex h-9 px-5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold items-center">Sign in</Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-[var(--accent)]" /> Admin Console
            </h1>
            <p className="text-sm text-[var(--fg-muted)]">Source ingestion, verification queue, duplicate detection & moderation.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              disabled={syncing !== null}
              onClick={() => runAction({ action: "archive_expired" }, "Archive expired")}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-semibold"
            >
              <Archive className="w-3.5 h-3.5" /> Archive Expired
            </button>
            <button
              disabled={syncing !== null}
              onClick={() => runAction({ action: "sync_all" }, "Sync all sources")}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold"
            >
              {syncing === "Sync all sources" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              Sync All Sources
            </button>
          </div>
        </div>

        {/* KPIs */}
        {data && (
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            {[
              { label: "Total Users", value: data.stats.totalUsers },
              { label: "Active Events", value: data.stats.totalHackathons },
              { label: "Archived", value: data.stats.archivedHackathons },
              { label: "Pending Subs", value: data.stats.pendingSubmissions },
              { label: "Open Reports", value: data.stats.openReports },
              { label: "Dup Alerts", value: data.stats.duplicatesCount },
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
                <div className="text-[11px] text-[var(--fg-subtle)]">{k.label}</div>
                <div className="text-xl font-bold mt-1">{k.value}</div>
              </div>
            ))}
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {[
            { id: "sources" as const, label: "Sources & Ingestion", icon: Database },
            { id: "submissions" as const, label: `Submissions (${data?.stats.pendingSubmissions ?? 0})`, icon: CheckCircle2 },
            { id: "reports" as const, label: `Reports (${data?.stats.openReports ?? 0})`, icon: Flag },
            { id: "duplicates" as const, label: `Duplicates (${data?.stats.duplicatesCount ?? 0})`, icon: Copy },
            { id: "users" as const, label: "Users", icon: Users },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold ${
                  tab === t.id
                    ? "bg-[var(--accent)] text-white"
                    : "bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        {loading || !data ? (
          <div className="h-48 rounded-2xl bg-[var(--surface)] animate-pulse" />
        ) : (
          <>
            {tab === "sources" && (
              <div className="space-y-5">
                <div className="grid md:grid-cols-2 gap-4">
                  {data.sources.map((s) => (
                    <div key={s.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-sm">{s.name}</h3>
                            <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--surface-muted)] font-mono">{s.type}</span>
                            <span className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                              s.status === "ACTIVE"
                                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                                : s.status === "ERROR"
                                  ? "bg-rose-500/15 text-rose-600"
                                  : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                            }`}>
                              {s.status}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--fg-subtle)] mt-1">{s.termsNote}</p>
                        </div>
                        {s.type === "API" && (
                          <button
                            disabled={syncing !== null}
                            onClick={() => runAction({ action: "sync_one", slug: s.slug }, s.name)}
                            className="h-8 px-3 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)] text-xs font-medium shrink-0 inline-flex items-center gap-1"
                          >
                            {syncing === s.name ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                            Sync
                          </button>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[var(--fg-muted)] pt-2 border-t border-[var(--border)]">
                        <span>Indexed: <strong>{s._count.hackathons}</strong></span>
                        <span>Last sync: {s.lastSyncedAt ? formatDate(s.lastSyncedAt) : "Never"}</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Sync Logs */}
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
                  <div className="px-5 py-3 border-b border-[var(--border)] text-sm font-semibold">Recent Ingestion Logs</div>
                  <table className="w-full text-xs">
                    <thead className="bg-[var(--surface-muted)] text-[var(--fg-subtle)]">
                      <tr>
                        <th className="text-left px-4 py-2">Source</th>
                        <th className="text-left px-4 py-2">Status</th>
                        <th className="text-right px-4 py-2">Fetched</th>
                        <th className="text-right px-4 py-2">Created</th>
                        <th className="text-right px-4 py-2">Updated</th>
                        <th className="text-right px-4 py-2">Dupes</th>
                        <th className="text-left px-4 py-2">When</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {data.syncLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="px-4 py-2.5 font-medium">{log.source.name}</td>
                          <td className="px-4 py-2.5">{log.status}</td>
                          <td className="px-4 py-2.5 text-right">{log.fetchedCount}</td>
                          <td className="px-4 py-2.5 text-right text-emerald-600">{log.createdCount}</td>
                          <td className="px-4 py-2.5 text-right">{log.updatedCount}</td>
                          <td className="px-4 py-2.5 text-right text-amber-600">{log.duplicateCount}</td>
                          <td className="px-4 py-2.5 text-[var(--fg-subtle)]">{formatDate(log.startedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === "submissions" && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
                {data.submissions.length === 0 ? (
                  <p className="p-8 text-center text-xs text-[var(--fg-subtle)]">No submissions in queue.</p>
                ) : (
                  data.submissions.map((s) => (
                    <div key={s.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold uppercase text-[var(--accent)]">{s.status}</div>
                        <div className="font-semibold text-sm">{s.title}</div>
                        <div className="text-xs text-[var(--fg-muted)]">{s.organiserName} · {s.city || s.mode} · by {s.submittedBy.email}</div>
                      </div>
                      {s.status === "PENDING" && (
                        <div className="flex gap-2">
                          <button onClick={() => reviewSubmission(s.id, "APPROVED")} className="h-8 px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve & Publish
                          </button>
                          <button onClick={() => reviewSubmission(s.id, "REJECTED")} className="h-8 px-3 rounded-lg bg-rose-600 text-white text-xs font-semibold inline-flex items-center gap-1">
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "reports" && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
                {data.reports.length === 0 ? (
                  <p className="p-8 text-center text-xs text-[var(--fg-subtle)]">No reports submitted.</p>
                ) : (
                  data.reports.map((r) => (
                    <div key={r.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-rose-500">{r.reason} · {r.status}</span>
                        <div className="font-semibold text-sm">{r.hackathon.title}</div>
                        <p className="text-xs text-[var(--fg-muted)] mt-0.5">{r.details}</p>
                        <div className="text-[11px] text-[var(--fg-subtle)] mt-1">Reported by {r.user.email}</div>
                      </div>
                      {r.status === "OPEN" && (
                        <div className="flex gap-2">
                          <button onClick={() => resolveReport(r.id, "RESOLVED")} className="h-8 px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold">Resolve</button>
                          <button onClick={() => resolveReport(r.id, "DISMISSED")} className="h-8 px-3 rounded-lg border border-[var(--border)] text-xs font-medium">Dismiss</button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "duplicates" && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
                {data.duplicates.length === 0 ? (
                  <p className="p-8 text-center text-xs text-[var(--fg-subtle)]">Zero potential duplicates detected across active listings!</p>
                ) : (
                  data.duplicates.map((dup, idx) => (
                    <div key={idx} className="p-4 space-y-2">
                      <div className="text-xs font-semibold text-amber-600">Similarity {(dup.score * 100).toFixed(0)}% — {dup.reason}</div>
                      <div className="grid sm:grid-cols-2 gap-3 text-xs">
                        <div className="p-3 rounded-lg bg-[var(--surface-muted)] flex items-center justify-between gap-2">
                          <div>
                            <div className="font-semibold">{dup.hackathonA.title}</div>
                            <div className="text-[var(--fg-subtle)]">{dup.hackathonA.sourcePlatform}</div>
                          </div>
                          <button onClick={() => deleteDuplicate(dup.hackathonA.id)} className="p-1.5 text-rose-500 hover:bg-[var(--surface)] rounded"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                        <div className="p-3 rounded-lg bg-[var(--surface-muted)] flex items-center justify-between gap-2">
                          <div>
                            <div className="font-semibold">{dup.hackathonB.title}</div>
                            <div className="text-[var(--fg-subtle)]">{dup.hackathonB.sourcePlatform}</div>
                          </div>
                          <button onClick={() => deleteDuplicate(dup.hackathonB.id)} className="p-1.5 text-rose-500 hover:bg-[var(--surface)] rounded"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "users" && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[var(--surface-muted)] text-[var(--fg-subtle)]">
                    <tr>
                      <th className="text-left px-4 py-2.5">Name</th>
                      <th className="text-left px-4 py-2.5">Email</th>
                      <th className="text-left px-4 py-2.5">Role</th>
                      <th className="text-right px-4 py-2.5">Saved</th>
                      <th className="text-right px-4 py-2.5">Tracked</th>
                      <th className="text-right px-4 py-2.5">Subs</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {data.users.map((u) => (
                      <tr key={u.id}>
                        <td className="px-4 py-2.5 font-medium">{u.name}</td>
                        <td className="px-4 py-2.5 text-[var(--fg-muted)]">{u.email}</td>
                        <td className="px-4 py-2.5">
                          <select
                            value={u.role}
                            onChange={(e) => changeUserRole(u.id, e.target.value)}
                            className="h-7 px-2 rounded border border-[var(--border)] bg-[var(--surface-muted)] text-[11px]"
                          >
                            <option value="STUDENT">STUDENT</option>
                            <option value="ORGANISER">ORGANISER</option>
                            <option value="ADMIN">ADMIN</option>
                          </select>
                        </td>
                        <td className="px-4 py-2.5 text-right">{u._count.savedHackathons}</td>
                        <td className="px-4 py-2.5 text-right">{u._count.registrations}</td>
                        <td className="px-4 py-2.5 text-right">{u._count.submissions}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}

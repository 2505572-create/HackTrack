"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  CalendarClock,
  Clock,
  Compass,
  ExternalLink,
  Globe,
  MapPin,
  Plus,
  Trash2,
  BookmarkCheck,
  Bell,
  AlertTriangle,
  Flag,
  Check,
  Users,
  Cpu,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/components/toast-provider";
import type { HackathonDTO } from "@/lib/hackathons";
import { daysUntil, formatDate, formatDateRange } from "@/lib/utils";

interface TrackedDashboardItem {
  hackathon: HackathonDTO;
  trackingStatus: string;
  currentStage: string;
  confirmationCode: string | null;
  teamName: string | null;
  personalNotes: string | null;
  isManual: boolean;
  nearestDeadlineIso: string | null;
}

interface UpcomingDeadline {
  id: string;
  hackathonId: string;
  slug: string;
  title: string;
  deadlineLabel: string;
  date: string;
  mode: string;
}

interface DashboardResponse {
  authenticated: boolean;
  stats: {
    registeredCount: number;
    manualCount: number;
    upcomingDeadlinesCount: number;
    completedCount: number;
  };
  trackedItems: TrackedDashboardItem[];
  upcomingDeadlines: UpcomingDeadline[];
}

const PIPELINE_STAGES = [
  { key: "Registered", label: "Registration" },
  { key: "Idea / Proposal", label: "Idea & Proposal" },
  { key: "Building", label: "Prototype & Dev" },
  { key: "Submitted", label: "Submission" },
  { key: "Completed", label: "Event Day / Pitch" },
];

const ALL_STAGE_OPTIONS = [
  "Planning",
  "Registered",
  "Idea / Proposal",
  "Building",
  "Submitted",
  "Finalist",
  "Completed",
];

const STATUS_OPTIONS = [
  { value: "REGISTERED", label: "Registered" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "PLANNING", label: "Planning" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "MISSED", label: "Missed" },
];

const DEFAULT_CHECKLIST = [
  { id: "team", label: "Team Formed", done: true },
  { id: "reg", label: "Registered Event", done: true },
  { id: "prop", label: "Submit Proposal Draft", done: false },
  { id: "pitch", label: "Prepare Pitch & Prototype", done: false },
];

function getStageIndex(stage: string, status: string): number {
  if (status === "COMPLETED" || stage === "Completed") return 4;
  if (stage === "Submitted" || stage === "Finalist") return 3;
  if (stage === "Building") return 2;
  if (stage === "Idea / Proposal") return 1;
  return 0;
}

function getProgressPct(stage: string, status: string): number {
  const idx = getStageIndex(stage, status);
  return Math.round(((idx + 1) / PIPELINE_STAGES.length) * 100);
}

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [sort, setSort] = useState<"nearest_deadline" | "event_date">("nearest_deadline");
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [checklist, setChecklist] = useState(DEFAULT_CHECKLIST);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("ht_quick_checklist");
      if (saved) setChecklist(JSON.parse(saved));
    } catch {
      // ignore
    }
  }, []);

  const toggleCheck = (id: string) => {
    setChecklist((prev) => {
      const next = prev.map((c) => (c.id === id ? { ...c, done: !c.done } : c));
      try {
        localStorage.setItem("ht_quick_checklist", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/hackathons/dashboard?sort=${sort}`, { cache: "no-store" });
      if (res.ok) setData((await res.json()) as DashboardResponse);
    } finally {
      setLoading(false);
    }
  }, [sort]);

  useEffect(() => {
    if (!authLoading) void load();
  }, [authLoading, load, user?.id]);

  const updateItem = async (hackathonId: string, patch: { trackingStatus?: string; currentStage?: string }) => {
    const res = await fetch("/api/tracking", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        hackathonId,
        action: "update_details",
        ...patch,
      }),
    });
    if (res.ok) {
      toast("Track progress updated.", "success");
      void load();
    }
  };

  const removeFromTracking = async (hackathonId: string, title: string) => {
    const res = await fetch(`/api/tracking?hackathonId=${encodeURIComponent(hackathonId)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast(`Removed "${title}" from dashboard tracking.`, "info");
      void load();
    }
  };

  const primaryItem = data?.trackedItems[0] ?? null;
  const nextDeadline = data?.upcomingDeadlines[0] ?? null;
  const nextDays = nextDeadline ? daysUntil(nextDeadline.date) : null;
  const primaryProgress = primaryItem
    ? getProgressPct(primaryItem.currentStage, primaryItem.trackingStatus)
    : 0;
  const primaryStageNum = primaryItem
    ? getStageIndex(primaryItem.currentStage, primaryItem.trackingStatus) + 1
    : 0;
  const doneTasks = checklist.filter((c) => c.done).length;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Top Title & Action Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {user ? `${user.name.split(" ")[0]}'s Hackathon Dashboard` : "My Hackathon Dashboard"}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--fg-muted)] mt-1">
              {user
                ? `${data?.trackedItems.length ?? 0} Active Hackathon Track${
                    nextDays !== null ? ` • Next Milestone in ${Math.max(0, nextDays)} Days` : ""
                  } • Track status, deadlines, and milestones at a glance.`
                : "Focused command center for your registered hackathons, deadlines, and milestones."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as "nearest_deadline" | "event_date")}
              className="h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-xs font-medium outline-none"
            >
              <option value="nearest_deadline">Sort: Nearest Deadline</option>
              <option value="event_date">Sort: Event Date</option>
            </select>
            <Link
              href="/my-hackathons"
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 hover:opacity-95 text-white text-xs font-semibold shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" /> Add Manual Hackathon
            </Link>
          </div>
        </div>

        {/* Signed-out state */}
        {!authLoading && !user && (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center space-y-4 max-w-xl mx-auto my-8">
            <BookmarkCheck className="w-10 h-10 text-[var(--accent)] mx-auto" />
            <h2 className="text-lg font-bold">Your personal hackathon command center</h2>
            <p className="text-sm text-[var(--fg-muted)]">
              Sign in to track registered hackathons, upload local college brochures, and get deadline alerts on your laptop or phone.
            </p>
            <div className="flex justify-center gap-3">
              <Link href="/login" className="h-9 px-5 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold inline-flex items-center">
                Sign in
              </Link>
              <Link href="/explore" className="h-9 px-5 rounded-xl border border-[var(--border)] text-xs font-semibold inline-flex items-center">
                Explore Hackathons
              </Link>
            </div>
          </div>
        )}

        {user && (
          <>
            {/* SUMMARY AT A GLANCE — 5 KPI Cards */}
            <div className="space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-subtle)]">
                Summary at a Glance
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5">
                {/* 1. Registered */}
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col justify-between">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--fg-muted)]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Registered
                  </div>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className="text-2xl font-bold">{data?.stats.registeredCount ?? 0}</span>
                    <span className="text-xs text-[var(--fg-subtle)]">Active Track</span>
                  </div>
                  <div className="mt-2.5">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 text-[10px] font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      {data?.stats.registeredCount ?? 0} Event{(data?.stats.registeredCount ?? 0) === 1 ? "" : "s"}
                    </span>
                  </div>
                </div>

                {/* 2. Manual / College */}
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col justify-between">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--fg-muted)]">
                    <BookmarkCheck className="w-3.5 h-3.5 text-indigo-400" /> Manual / College
                  </div>
                  <div className="text-2xl font-bold mt-2">{data?.stats.manualCount ?? 0}</div>
                  <div className="mt-2.5">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-400 text-[10px] font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-violet-400" />
                      Campus & Custom
                    </span>
                  </div>
                </div>

                {/* 3. Days to Event */}
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col justify-between">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--fg-muted)]">
                    <Clock className="w-3.5 h-3.5 text-amber-400" /> Days to Next
                  </div>
                  <div className="flex items-baseline gap-1.5 mt-2">
                    <span className="text-2xl font-bold text-amber-400">
                      {nextDays !== null ? Math.max(0, nextDays) : "—"}
                    </span>
                    <span className="text-sm font-semibold text-amber-400/90">
                      {nextDays !== null ? "Days Left" : "No dates"}
                    </span>
                  </div>
                  <div className="mt-2.5">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 text-[10px] font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                      {nextDeadline ? formatDate(nextDeadline.date, user.timezone) : "Add deadline"}
                    </span>
                  </div>
                </div>

                {/* 4. Completed */}
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col justify-between">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--fg-muted)]">
                    <CalendarClock className="w-3.5 h-3.5 text-sky-400" /> Completed
                  </div>
                  <div className="text-2xl font-bold mt-2">{data?.stats.completedCount ?? 0}</div>
                  <div className="mt-2.5">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[var(--surface-muted)] text-[var(--fg-subtle)] text-[10px] font-medium">
                      {data?.trackedItems.length ?? 0} total tracked
                    </span>
                  </div>
                </div>

                {/* 5. Track Progress */}
                <div className="col-span-2 md:col-span-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--fg-muted)]">
                      Track Progress
                    </div>
                    <div className="text-2xl font-bold mt-1.5">{primaryProgress}%</div>
                    <div className="text-[10px] text-[var(--fg-subtle)] mt-1">
                      {primaryItem ? `Stage ${primaryStageNum}/5 • ${primaryItem.currentStage}` : "No active track"}
                    </div>
                  </div>
                  <svg className="w-12 h-12 -rotate-90 shrink-0" viewBox="0 0 36 36">
                    <circle cx="18" cy="18" r="15" fill="none" stroke="var(--surface-muted)" strokeWidth="3.5" />
                    <circle
                      cx="18"
                      cy="18"
                      r="15"
                      fill="none"
                      stroke="#6366f1"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeDasharray={`${(primaryProgress / 100) * 94.2} 94.2`}
                    />
                  </svg>
                </div>
              </div>
            </div>

            {/* MAIN 2-COLUMN WORKSPACE */}
            <div className="grid lg:grid-cols-3 gap-5 items-start">
              {/* LEFT: ACTIVE TRACK (2 cols) */}
              <div className="lg:col-span-2 space-y-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-subtle)]">
                  Active Track ({data?.trackedItems.length ?? 0})
                </div>

                {loading ? (
                  <div className="h-64 rounded-2xl bg-[var(--surface)] border border-[var(--border)] animate-pulse" />
                ) : !data || data.trackedItems.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-10 text-center space-y-3">
                    <h3 className="font-semibold text-base">No active hackathon track yet</h3>
                    <p className="text-xs text-[var(--fg-muted)] max-w-md mx-auto">
                      Confirm a registration from Explore Hackathons or upload a brochure in My Hackathons to start your progress pipeline.
                    </p>
                    <div className="flex flex-wrap justify-center gap-2 pt-1">
                      <Link href="/explore" className="h-9 px-4 rounded-xl border border-[var(--border)] text-xs font-semibold inline-flex items-center gap-1.5">
                        <Compass className="w-3.5 h-3.5" /> Explore Hackathons
                      </Link>
                      <Link href="/my-hackathons" className="h-9 px-4 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold inline-flex items-center gap-1.5">
                        <Plus className="w-3.5 h-3.5" /> Add / Upload Brochure
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {data.trackedItems.map((item) => {
                      const h = item.hackathon;
                      const stageIdx = getStageIndex(item.currentStage, item.trackingStatus);
                      const pct = getProgressPct(item.currentStage, item.trackingStatus);
                      const nearestIso = item.nearestDeadlineIso || h.startDate || h.registrationDeadline;
                      const dLeft = daysUntil(nearestIso);

                      return (
                        <article
                          key={h.id}
                          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-5 shadow-sm"
                        >
                          {/* Card Top Header */}
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div className="flex items-start gap-3.5 min-w-0">
                              <div className="w-11 h-11 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] flex items-center justify-center shrink-0">
                                <Cpu className="w-5 h-5 text-indigo-400" />
                              </div>
                              <div className="min-w-0">
                                <Link href={`/hackathons/${h.slug}`} className="font-bold text-lg hover:text-[var(--accent)] transition-colors block truncate">
                                  {h.title}
                                </Link>
                                <p className="text-xs text-[var(--fg-muted)] truncate">
                                  {h.organiserName} {h.city ? `• ${h.city}` : ""}
                                </p>
                                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-bold uppercase">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> {item.trackingStatus}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300 text-[10px] font-semibold">
                                    Stage: {item.currentStage}
                                  </span>
                                  {item.isManual && (
                                    <span className="px-2 py-0.5 rounded-full bg-[var(--surface-muted)] text-[var(--fg-muted)] text-[10px] font-medium">
                                      Manual Entry
                                    </span>
                                  )}
                                  <span className="px-2 py-0.5 rounded-full bg-[var(--surface-muted)] text-[var(--fg-muted)] text-[10px] font-medium">
                                    {h.mode}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <a
                                href={h.registrationUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 hover:opacity-95 text-white text-xs font-semibold"
                              >
                                Official Page <ExternalLink className="w-3 h-3" />
                              </a>
                              <button
                                onClick={() => removeFromTracking(h.id, h.title)}
                                title="Remove from tracking"
                                className="w-8 h-8 rounded-xl border border-[var(--border)] hover:bg-rose-500/10 hover:text-rose-400 flex items-center justify-center text-[var(--fg-subtle)] transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* 5-Stage Horizontal Progress Stepper */}
                          <div className="pt-1">
                            <div className="grid grid-cols-5 gap-1 relative">
                              <div className="absolute top-3.5 left-[10%] right-[10%] h-0.5 bg-[var(--surface-muted)]" />
                              <div
                                className="absolute top-3.5 left-[10%] h-0.5 bg-gradient-to-r from-emerald-500 to-indigo-500 transition-all"
                                style={{ width: `${(stageIdx / 4) * 80}%` }}
                              />
                              {PIPELINE_STAGES.map((st, idx) => {
                                const isDone = idx < stageIdx;
                                const isCurrent = idx === stageIdx;
                                return (
                                  <button
                                    key={st.key}
                                    type="button"
                                    onClick={() => updateItem(h.id, { currentStage: st.key })}
                                    className="relative z-10 flex flex-col items-center text-center group"
                                    title={`Set stage to ${st.label}`}
                                  >
                                    <div
                                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border transition-all ${
                                        isDone
                                          ? "bg-emerald-500 border-emerald-400 text-white"
                                          : isCurrent
                                            ? "bg-amber-500/20 border-amber-400 text-amber-300 ring-4 ring-amber-500/15"
                                            : "bg-[var(--surface-muted)] border-[var(--border-strong)] text-[var(--fg-subtle)] group-hover:border-indigo-400"
                                      }`}
                                    >
                                      {isDone ? (
                                        <Check className="w-3.5 h-3.5" />
                                      ) : idx === 4 ? (
                                        <Flag className="w-3 h-3" />
                                      ) : isCurrent ? (
                                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                                      ) : null}
                                    </div>
                                    <span
                                      className={`mt-2 text-[11px] font-medium leading-tight ${
                                        isCurrent
                                          ? "text-amber-400 font-semibold"
                                          : isDone
                                            ? "text-[var(--fg)]"
                                            : "text-[var(--fg-subtle)]"
                                      }`}
                                    >
                                      {st.label}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Amber Alert Banner */}
                          {nearestIso && dLeft !== null && (
                            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 flex items-center justify-center gap-2 text-xs font-medium text-amber-300">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              <span>
                                {dLeft <= 0
                                  ? `Milestone / Event is today (${formatDate(nearestIso, user.timezone)})`
                                  : `${dLeft} Day${dLeft === 1 ? "" : "s"} until next milestone on ${formatDate(nearestIso, user.timezone)}`}
                              </span>
                            </div>
                          )}

                          {/* 3 Info Sub-cards */}
                          <div className="grid sm:grid-cols-3 gap-3">
                            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3">
                              <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--fg-subtle)] flex items-center gap-1">
                                {h.mode === "ONLINE" ? <Globe className="w-3 h-3" /> : <MapPin className="w-3 h-3" />}
                                Mode & Event Date
                              </div>
                              <div className="text-xs font-semibold mt-1">
                                {h.mode} • {formatDateRange(h.startDate, h.endDate, user.timezone)}
                              </div>
                              {h.eventTiming && (
                                <div className="text-[11px] text-[var(--fg-subtle)] mt-0.5">{h.eventTiming}</div>
                              )}
                            </div>

                            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3">
                              <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--fg-subtle)] flex items-center gap-1">
                                <CalendarClock className="w-3 h-3" /> Deadlines
                              </div>
                              <div className="text-xs font-semibold mt-1">
                                {h.proposalDeadline
                                  ? `Proposal: ${formatDate(h.proposalDeadline, user.timezone)}`
                                  : h.registrationDeadline
                                    ? `Reg: ${formatDate(h.registrationDeadline, user.timezone)}`
                                    : "No cutoff set"}
                              </div>
                              {h.proposalDeadline && h.registrationDeadline && (
                                <div className="text-[11px] text-[var(--fg-subtle)] mt-0.5">
                                  Reg: {formatDate(h.registrationDeadline, user.timezone)}
                                </div>
                              )}
                            </div>

                            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3">
                              <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--fg-subtle)] flex items-center gap-1">
                                <Users className="w-3 h-3" /> Team & Tasks
                              </div>
                              <div className="text-xs font-semibold mt-1">
                                {doneTasks} / {checklist.length} Tasks Completed
                              </div>
                              <div className="text-[11px] text-[var(--fg-subtle)] mt-0.5 truncate">
                                {item.teamName ? `Team: ${item.teamName}` : "Update team in My Hackathons"}
                              </div>
                            </div>
                          </div>

                          {/* Card Footer Controls + Progress Bar */}
                          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[var(--border)]">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <label className="flex items-center gap-1.5 text-xs text-[var(--fg-muted)]">
                                Status:
                                <select
                                  value={item.trackingStatus}
                                  onChange={(e) => updateItem(h.id, { trackingStatus: e.target.value })}
                                  className="h-7 px-2 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs font-medium text-[var(--fg)]"
                                >
                                  {STATUS_OPTIONS.map((o) => (
                                    <option key={o.value} value={o.value}>{o.label}</option>
                                  ))}
                                </select>
                              </label>
                              <label className="flex items-center gap-1.5 text-xs text-[var(--fg-muted)]">
                                Stage:
                                <select
                                  value={item.currentStage}
                                  onChange={(e) => updateItem(h.id, { currentStage: e.target.value })}
                                  className="h-7 px-2 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs font-medium text-[var(--fg)]"
                                >
                                  {ALL_STAGE_OPTIONS.map((st) => (
                                    <option key={st} value={st}>{st}</option>
                                  ))}
                                </select>
                              </label>
                            </div>

                            <div className="flex items-center gap-2.5 min-w-[160px]">
                              <span className="text-[11px] text-[var(--fg-subtle)]">Progress:</span>
                              <span className="text-xs font-bold">{pct}%</span>
                              <div className="w-20 h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* RIGHT COMMAND SIDEBAR (1 col) */}
              <div className="space-y-4">
                {/* 1. Next Deadline Countdown */}
                <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-subtle)]">
                    Next Deadline Countdown
                  </div>
                  {nextDeadline ? (
                    <div className="rounded-xl border border-amber-500/35 bg-gradient-to-br from-amber-500/15 to-amber-500/5 p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xl font-extrabold text-amber-400 tracking-tight">
                          {nextDays !== null && nextDays <= 0 ? "TODAY" : `${nextDays ?? 0} DAYS LEFT`}
                        </span>
                        <Clock className="w-4 h-4 text-amber-400" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold">
                          {nextDeadline.deadlineLabel}: {nextDeadline.title}
                        </div>
                        <div className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                          {formatDate(nextDeadline.date, user.timezone)}
                        </div>
                      </div>
                      <div className="h-1.5 rounded-full bg-black/20 overflow-hidden">
                        <div className="h-full w-3/4 rounded-full bg-amber-400" />
                      </div>
                      <Link href="/calendar" className="inline-block text-xs font-semibold text-amber-400 hover:underline pt-0.5">
                        View Calendar →
                      </Link>
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--fg-subtle)]">No upcoming deadlines on tracked events.</p>
                  )}
                </section>

                {/* 2. Milestone Timeline */}
                <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-subtle)]">
                    Milestone Timeline
                  </div>
                  {data && data.upcomingDeadlines.length > 0 ? (
                    <ul className="space-y-3">
                      {data.upcomingDeadlines.slice(0, 5).map((dl) => (
                        <li key={dl.id} className="flex items-start gap-2.5 text-xs">
                          <span className="text-[11px] text-[var(--fg-subtle)] w-20 shrink-0">
                            {formatDate(dl.date, user.timezone)}
                          </span>
                          <span className="w-2 h-2 rounded-full bg-indigo-400 mt-1.5 shrink-0" />
                          <Link href={`/hackathons/${dl.slug}`} className="font-medium hover:text-[var(--accent)] leading-snug">
                            {dl.deadlineLabel}: {dl.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-[var(--fg-subtle)]">Add hackathons with deadlines to build your timeline.</p>
                  )}
                </section>

                {/* 3. Deadline Alerts */}
                <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-subtle)]">
                      Deadline Alerts
                    </div>
                    <Bell className="w-3.5 h-3.5 text-[var(--accent)]" />
                  </div>
                  <div className="text-xs text-[var(--fg-muted)] space-y-1">
                    <div>Alerts: 7d • 3d • 1d • Day-of</div>
                    <div className={user.profile?.reminderPush ? "text-emerald-400 font-medium" : "text-[var(--fg-subtle)]"}>
                      {user.profile?.reminderPush
                        ? "Browser push notifications enabled"
                        : "Browser push notifications not enabled"}
                    </div>
                  </div>
                  <Link
                    href="/settings"
                    className="w-full h-9 rounded-xl border border-[var(--border)] hover:bg-[var(--surface-muted)] text-xs font-semibold flex items-center justify-center transition-colors"
                  >
                    Manage Notification Settings
                  </Link>
                </section>

                {/* 4. Quick Checklist */}
                <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-subtle)]">
                    Quick Checklist
                  </div>
                  <ul className="space-y-2">
                    {checklist.map((c) => (
                      <li key={c.id}>
                        <label className="flex items-center gap-2.5 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={c.done}
                            onChange={() => toggleCheck(c.id)}
                            className="accent-emerald-500 w-3.5 h-3.5 rounded"
                          />
                          <span className={c.done ? "line-through text-[var(--fg-subtle)]" : "text-[var(--fg)]"}>
                            {c.label}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

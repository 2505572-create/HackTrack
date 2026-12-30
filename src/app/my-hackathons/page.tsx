"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  BookmarkCheck,
  Plus,
  ExternalLink,
  CheckCircle2,
  Clock,
  X,
  Users,
  StickyNote,
  Loader2,
  Pencil,
  Trash2,
  FileUp,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/components/toast-provider";
import type { HackathonDTO } from "@/lib/hackathons";
import { formatDate, formatDeadlineBadge } from "@/lib/utils";

interface TrackedItem {
  hackathon: HackathonDTO;
  trackingStatus: string;
  currentStage: string;
  trackOnDashboard: boolean;
  externalClickedAt: string | null;
  registeredAt: string | null;
  confirmationCode: string | null;
  teamName: string | null;
  teamMembers: Array<{ name: string; email?: string; role?: string }>;
  personalNotes: string;
  isSaved: boolean;
  isManual: boolean;
  updatedAt: string;
}

const TABS = [
  { key: "manual", label: "My Manual Hackathons" },
  { key: "registered", label: "Registered" },
  { key: "planning", label: "Planning to Register" },
  { key: "saved", label: "Saved" },
  { key: "upcoming", label: "Upcoming" },
  { key: "completed", label: "Completed" },
  { key: "missed", label: "Missed" },
] as const;

const EMPTY_MANUAL = {
  id: "",
  title: "",
  organiserName: "",
  themes: "",
  description: "",
  proposalDeadline: "",
  registrationDeadline: "",
  startDate: "",
  endDate: "",
  eventTiming: "",
  mode: "OFFLINE",
  city: "",
  state: "",
  prizePoolText: "",
  registrationUrl: "",
  personalNotes: "",
  bannerUrl: "",
  detailsUrl: "",
  trackOnDashboard: true,
  isCollegeEvent: true,
};

function toDatetimeLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function MyHackathonsContent() {
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("manual");
  const [items, setItems] = useState<TrackedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingBrochure, setUploadingBrochure] = useState(false);
  const [brochureMethod, setBrochureMethod] = useState<string | null>(null);

  const [editing, setEditing] = useState<TrackedItem | null>(null);
  const [editStatus, setEditStatus] = useState("PLANNING");
  const [editStage, setEditStage] = useState("Registered");
  const [editTeam, setEditTeam] = useState("");
  const [editCode, setEditCode] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editTrackOnDash, setEditTrackOnDash] = useState(true);

  const [showManualModal, setShowManualModal] = useState(false);
  const [savingManual, setSavingManual] = useState(false);
  const [manual, setManual] = useState(EMPTY_MANUAL);

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true);
    try {
      const res = await fetch("/api/tracking", { cache: "no-store" });
      if (res.ok) {
        const j = (await res.json()) as { items: TrackedItem[] };
        setItems(j.items);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading) void load();
  }, [authLoading, load]);

  useEffect(() => {
    const preset = searchParams.get("preset");
    const from = searchParams.get("from");
    if (preset === "kiit") {
      setManual({
        ...EMPTY_MANUAL,
        organiserName: "KIIT University",
        city: "Bhubaneswar",
        state: "Odisha",
        isCollegeEvent: true,
      });
      setBrochureMethod(null);
      setShowManualModal(true);
    } else if (from === "brochure") {
      try {
        const raw = sessionStorage.getItem("hacktrack_brochure_draft");
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<typeof EMPTY_MANUAL>;
          setManual({ ...EMPTY_MANUAL, ...parsed });
          sessionStorage.removeItem("hacktrack_brochure_draft");
          setBrochureMethod("extracted");
          setShowManualModal(true);
        }
      } catch {
        // ignore
      }
    }
  }, [searchParams]);

  const handleBrochureUpload = async (file: File) => {
    setUploadingBrochure(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/hackathons/brochure", { method: "POST", body: fd });
      const data = (await res.json()) as {
        saved?: boolean;
        hackathon?: { title: string };
        remindersCreated?: number;
        error?: string;
      };
      if (!res.ok || !data.hackathon) {
        toast(data.error || "Could not process brochure", "error");
        return;
      }
      setShowManualModal(false);
      setTab("manual");
      toast(
        `Added "${data.hackathon.title}" directly to your tracker & Dashboard!`,
        "success"
      );
      void load();
    } finally {
      setUploadingBrochure(false);
    }
  };

  const now = Date.now();
  const getCount = (k: (typeof TABS)[number]["key"]) =>
    items.filter((x) => {
      if (k === "manual") return x.isManual;
      if (k === "saved") return x.isSaved;
      if (k === "planning") return x.trackingStatus === "PLANNING";
      if (k === "registered") return ["REGISTERED", "CONFIRMED"].includes(x.trackingStatus);
      if (k === "upcoming")
        return x.hackathon.startDate && new Date(x.hackathon.startDate).getTime() > now && !["CANCELLED", "MISSED", "COMPLETED"].includes(x.trackingStatus);
      if (k === "completed") return x.trackingStatus === "COMPLETED";
      if (k === "missed") return ["MISSED", "CANCELLED"].includes(x.trackingStatus);
      return false;
    }).length;

  const filtered = items.filter((x) => {
    if (tab === "manual") return x.isManual;
    if (tab === "saved") return x.isSaved;
    if (tab === "planning") return x.trackingStatus === "PLANNING";
    if (tab === "registered") return ["REGISTERED", "CONFIRMED"].includes(x.trackingStatus);
    if (tab === "upcoming")
      return x.hackathon.startDate && new Date(x.hackathon.startDate).getTime() > now && !["CANCELLED", "MISSED", "COMPLETED"].includes(x.trackingStatus);
    if (tab === "completed") return x.trackingStatus === "COMPLETED";
    if (tab === "missed") return ["MISSED", "CANCELLED"].includes(x.trackingStatus);
    return true;
  });

  const saveEdit = async () => {
    if (!editing) return;
    const res = await fetch("/api/tracking", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        hackathonId: editing.hackathon.id,
        action: "update_details",
        trackingStatus: editStatus,
        currentStage: editStage,
        trackOnDashboard: editTrackOnDash,
        teamName: editTeam,
        confirmationCode: editCode,
        personalNotes: editNotes,
      }),
    });
    if (res.ok) {
      toast("Tracking details updated.", "success");
      setEditing(null);
      void load();
    }
  };

  const quickMarkRegistered = async (id: string) => {
    const res = await fetch("/api/tracking", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hackathonId: id, action: "update_status", trackingStatus: "REGISTERED", trackOnDashboard: true }),
    });
    if (res.ok) {
      toast("Confirmed as Registered! Appears on Dashboard.", "success");
      void load();
    }
  };

  const openEditManual = (item: TrackedItem) => {
    const h = item.hackathon;
    setManual({
      id: h.id,
      title: h.title,
      organiserName: h.organiserName,
      themes: h.themes.join(", "),
      description: h.description,
      proposalDeadline: toDatetimeLocal(h.proposalDeadline),
      registrationDeadline: toDatetimeLocal(h.registrationDeadline),
      startDate: h.startDate ? h.startDate.slice(0, 10) : "",
      endDate: h.endDate ? h.endDate.slice(0, 10) : "",
      eventTiming: h.eventTiming || "",
      mode: h.mode,
      city: h.city || "",
      state: h.state || "",
      prizePoolText: h.prizePoolText || "",
      registrationUrl: h.registrationUrl,
      personalNotes: item.personalNotes || "",
      bannerUrl: h.bannerUrl || "",
      detailsUrl: h.detailsUrl || "",
      trackOnDashboard: item.trackOnDashboard,
      isCollegeEvent: h.isCollegeEvent,
    });
    setShowManualModal(true);
  };

  const deleteManualHackathon = async (id: string, title: string) => {
    const res = await fetch(`/api/hackathons/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast(`Deleted "${title}".`, "info");
      void load();
    }
  };

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingManual(true);
    try {
      const payload = {
        title: manual.title,
        organiserName: manual.organiserName,
        themes: manual.themes.split(",").map((s) => s.trim()).filter(Boolean),
        description: manual.description,
        mode: manual.mode,
        city: manual.city || undefined,
        state: manual.state || undefined,
        startDate: manual.startDate ? new Date(manual.startDate).toISOString() : null,
        endDate: manual.endDate ? new Date(manual.endDate).toISOString() : null,
        registrationDeadline: manual.registrationDeadline ? new Date(manual.registrationDeadline).toISOString() : null,
        proposalDeadline: manual.proposalDeadline ? new Date(manual.proposalDeadline).toISOString() : null,
        eventTiming: manual.eventTiming || null,
        prizePoolText: manual.prizePoolText || undefined,
        registrationUrl: manual.registrationUrl,
        personalNotes: manual.personalNotes || null,
        bannerUrl: manual.bannerUrl || null,
        detailsUrl: manual.detailsUrl || null,
        trackOnDashboard: manual.trackOnDashboard,
        isCollegeEvent: manual.isCollegeEvent,
      };

      const isEdit = Boolean(manual.id);
      const res = await fetch(isEdit ? `/api/hackathons/${manual.id}` : "/api/hackathons", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast(data.error || "Could not save hackathon", "error");
        return;
      }
      toast(isEdit ? "Hackathon updated & reminders synced!" : "Added & deadline reminders scheduled!", "success");
      setShowManualModal(false);
      setManual(EMPTY_MANUAL);
      setTab("manual");
      void load();
    } finally {
      setSavingManual(false);
    }
  };

  if (!authLoading && !user) {
    return (
      <AppShell>
        <div className="max-w-lg mx-auto my-12 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center space-y-4">
          <BookmarkCheck className="w-10 h-10 text-[var(--accent)] mx-auto" />
          <h1 className="text-xl font-bold">My Hackathons</h1>
          <p className="text-sm text-[var(--fg-muted)]">
            Sign in to add college or private hackathons manually, track proposal & registration deadlines, and receive alerts.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link href="/login" className="h-9 px-5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold inline-flex items-center">Sign in</Link>
            <Link href="/signup" className="h-9 px-5 rounded-lg border border-[var(--border)] text-xs font-semibold inline-flex items-center">Create account</Link>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">My Hackathons</h1>
            <p className="text-sm text-[var(--fg-muted)] mt-0.5">
              Manually add college or private hackathons, manage proposal & registration deadlines, and organize tracked events.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-xs font-semibold cursor-pointer">
              {uploadingBrochure ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileUp className="w-4 h-4 text-[var(--accent)]" />}
              Upload Brochure
              <input
                type="file"
                accept="application/pdf,image/*"
                className="hidden"
                disabled={uploadingBrochure}
                onChange={(e) => e.target.files?.[0] && handleBrochureUpload(e.target.files[0])}
              />
            </label>
            <button
              onClick={() => { setManual(EMPTY_MANUAL); setBrochureMethod(null); setShowManualModal(true); }}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" /> Add Hackathon
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                tab === t.key
                  ? "bg-[var(--accent)] text-white"
                  : "bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-muted)]"
              }`}
            >
              {t.label}
              <span className={`px-1.5 py-0.5 rounded text-[10px] ${tab === t.key ? "bg-white/20" : "bg-[var(--surface-muted)]"}`}>
                {getCount(t.key)}
              </span>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="h-40 rounded-2xl bg-[var(--surface)] animate-pulse" />
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-12 text-center space-y-3">
            <h3 className="font-semibold">Nothing in &ldquo;{TABS.find((t) => t.key === tab)?.label}&rdquo; yet</h3>
            <p className="text-xs text-[var(--fg-muted)]">Add a college hackathon manually or explore live hackathons.</p>
            <div className="flex justify-center gap-2">
              <Link href="/explore" className="h-8 px-4 rounded-lg border border-[var(--border)] text-xs font-medium inline-flex items-center">Explore Hackathons</Link>
              <button onClick={() => { setManual(EMPTY_MANUAL); setShowManualModal(true); }} className="h-8 px-4 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold">Add Hackathon</button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((item) => {
              const dl = formatDeadlineBadge(item.hackathon.proposalDeadline || item.hackathon.registrationDeadline);
              return (
                <div
                  key={item.hackathon.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-bold uppercase">
                        {item.trackingStatus}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[var(--surface-muted)] text-[10px] font-medium">
                        {item.currentStage}
                      </span>
                      {item.hackathon.proposalDeadline && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                          <Clock className="w-3 h-3" /> Proposal: {formatDate(item.hackathon.proposalDeadline)}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-[11px] text-[var(--fg-muted)]">
                        Reg: {formatDate(item.hackathon.registrationDeadline)} ({dl.label})
                      </span>
                    </div>
                    <Link href={`/hackathons/${item.hackathon.slug}`} className="block font-semibold text-base hover:text-[var(--accent)] truncate">
                      {item.hackathon.title}
                    </Link>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--fg-muted)]">
                      <span>{item.hackathon.organiserName}</span>
                      {item.hackathon.eventTiming && <span>Timing: {item.hackathon.eventTiming}</span>}
                      {item.teamName && <span className="inline-flex items-center gap-1"><Users className="w-3 h-3" /> {item.teamName}</span>}
                      {item.personalNotes && <span className="inline-flex items-center gap-1 truncate max-w-xs"><StickyNote className="w-3 h-3" /> {item.personalNotes}</span>}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {!["REGISTERED", "CONFIRMED", "COMPLETED"].includes(item.trackingStatus) && (
                      <button
                        onClick={() => quickMarkRegistered(item.hackathon.id)}
                        className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Confirm Registered
                      </button>
                    )}
                    {item.isManual && (
                      <>
                        <button
                          onClick={() => openEditManual(item)}
                          className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)] text-xs font-medium"
                        >
                          <Pencil className="w-3 h-3" /> Edit Event
                        </button>
                        <button
                          onClick={() => deleteManualHackathon(item.hackathon.id, item.hackathon.title)}
                          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-[var(--border)] hover:bg-rose-500/10 hover:text-rose-500 text-xs"
                          title="Delete manual hackathon"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => {
                        setEditing(item);
                        setEditStatus(item.trackingStatus);
                        setEditStage(item.currentStage);
                        setEditTrackOnDash(item.trackOnDashboard);
                        setEditTeam(item.teamName || "");
                        setEditCode(item.confirmationCode || "");
                        setEditNotes(item.personalNotes || "");
                      }}
                      className="h-8 px-3 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)] text-xs font-medium"
                    >
                      Status & Notes
                    </button>
                    <a
                      href={item.hackathon.registrationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)] text-xs font-medium"
                    >
                      Official <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Status & Notes Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
            <div className="flex items-start justify-between">
              <h3 className="font-bold text-base truncate pr-4">{editing.hackathon.title}</h3>
              <button onClick={() => setEditing(null)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-medium text-[var(--fg-muted)] block mb-1">Status</label>
                <select value={editStatus} onChange={(e) => setEditStatus(e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs">
                  <option value="SAVED">Saved</option>
                  <option value="PLANNING">Planning</option>
                  <option value="REGISTERED">Registered</option>
                  <option value="CONFIRMED">Confirmed</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELLED">Cancelled</option>
                  <option value="MISSED">Missed</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--fg-muted)] block mb-1">Current Stage</label>
                <select value={editStage} onChange={(e) => setEditStage(e.target.value)} className="w-full h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs">
                  <option value="Planning">Planning</option>
                  <option value="Idea / Proposal">Idea / Proposal</option>
                  <option value="Registered">Registered</option>
                  <option value="Building">Building</option>
                  <option value="Submitted">Submitted</option>
                  <option value="Finalist">Finalist</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
            </div>
            <input value={editTeam} onChange={(e) => setEditTeam(e.target.value)} placeholder="Team name" className="w-full h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />
            <input value={editCode} onChange={(e) => setEditCode(e.target.value)} placeholder="Registration confirmation ID" className="w-full h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />
            <textarea rows={3} value={editNotes} onChange={(e) => setEditNotes(e.target.value)} placeholder="Personal notes..." className="w-full p-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs resize-none" />
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={editTrackOnDash} onChange={(e) => setEditTrackOnDash(e.target.checked)} className="accent-indigo-600" />
              Show on Dashboard
            </label>
            <button onClick={saveEdit} className="w-full h-9 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold">
              Save Changes
            </button>
          </div>
        </div>
      )}

      {/* Add / Edit Manual Hackathon Modal */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={handleSaveManual} className="w-full max-w-2xl my-8 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-3.5">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-bold text-base">{manual.id ? "Edit Manual Hackathon" : "Add Hackathon Manually"}</h3>
                <p className="text-xs text-[var(--fg-subtle)]">Track college or private hackathons with proposal, registration & event reminders.</p>
              </div>
              <button type="button" onClick={() => setShowManualModal(false)}><X className="w-4 h-4" /></button>
            </div>

            {!manual.id && (
              <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)]/60">
                <div className="text-xs">
                  <div className="font-semibold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
                    Have a PDF or poster brochure?
                  </div>
                  <div className="text-[11px] text-[var(--fg-subtle)]">
                    {brochureMethod
                      ? "Brochure attached! Review the extracted fields below."
                      : "Upload a brochure image or PDF to auto-fill & attach it."}
                  </div>
                </div>
                <label className="shrink-0 inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[var(--surface)] border border-[var(--border)] hover:bg-[var(--surface-muted)] text-xs font-semibold cursor-pointer">
                  {uploadingBrochure ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileUp className="w-3.5 h-3.5" />}
                  {manual.detailsUrl ? "Replace File" : "Choose File"}
                  <input
                    type="file"
                    accept="application/pdf,image/*"
                    className="hidden"
                    disabled={uploadingBrochure}
                    onChange={(e) => e.target.files?.[0] && handleBrochureUpload(e.target.files[0])}
                  />
                </label>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3">
              <input required value={manual.title} onChange={(e) => setManual({ ...manual, title: e.target.value })} placeholder="Hackathon Name *" className="h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />
              <input required value={manual.organiserName} onChange={(e) => setManual({ ...manual, organiserName: e.target.value })} placeholder="Organizing Institution / College *" className="h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />
            </div>

            <input value={manual.themes} onChange={(e) => setManual({ ...manual, themes: e.target.value })} placeholder="Theme or Topic (comma-separated, e.g. AI/ML, FinTech)" className="w-full h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />

            <textarea required minLength={10} rows={3} value={manual.description} onChange={(e) => setManual({ ...manual, description: e.target.value })} placeholder="Hackathon description, rules & problem statement *" className="w-full p-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs resize-none" />

            <div className="grid sm:grid-cols-2 gap-3 text-[11px]">
              <label className="space-y-1">
                <span className="text-[var(--fg-subtle)] font-medium">Idea / Proposal Submission Deadline</span>
                <input type="datetime-local" value={manual.proposalDeadline} onChange={(e) => setManual({ ...manual, proposalDeadline: e.target.value })} className="w-full h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />
              </label>
              <label className="space-y-1">
                <span className="text-[var(--fg-subtle)] font-medium">Registration Deadline</span>
                <input type="datetime-local" value={manual.registrationDeadline} onChange={(e) => setManual({ ...manual, registrationDeadline: e.target.value })} className="w-full h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />
              </label>
            </div>

            <div className="grid sm:grid-cols-3 gap-3 text-[11px]">
              <label className="space-y-1">
                <span className="text-[var(--fg-subtle)] font-medium">Event Start Date</span>
                <input type="date" value={manual.startDate} onChange={(e) => setManual({ ...manual, startDate: e.target.value })} className="w-full h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />
              </label>
              <label className="space-y-1">
                <span className="text-[var(--fg-subtle)] font-medium">Event End Date</span>
                <input type="date" value={manual.endDate} onChange={(e) => setManual({ ...manual, endDate: e.target.value })} className="w-full h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />
              </label>
              <label className="space-y-1">
                <span className="text-[var(--fg-subtle)] font-medium">Event Timing</span>
                <input value={manual.eventTiming} onChange={(e) => setManual({ ...manual, eventTiming: e.target.value })} placeholder="e.g. 9:00 AM – 6:00 PM" className="w-full h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />
              </label>
            </div>

            <div className="grid sm:grid-cols-3 gap-2.5">
              <select value={manual.mode} onChange={(e) => setManual({ ...manual, mode: e.target.value })} className="h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs">
                <option value="OFFLINE">Offline</option>
                <option value="ONLINE">Online</option>
                <option value="HYBRID">Hybrid</option>
              </select>
              <input value={manual.city} onChange={(e) => setManual({ ...manual, city: e.target.value })} placeholder="City" className="h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />
              <input value={manual.prizePoolText} onChange={(e) => setManual({ ...manual, prizePoolText: e.target.value })} placeholder="Prize pool (optional)" className="h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />
            </div>

            <input required type="url" value={manual.registrationUrl} onChange={(e) => setManual({ ...manual, registrationUrl: e.target.value })} placeholder="Official website or registration link (https://...) *" className="w-full h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />
            <textarea rows={2} value={manual.personalNotes} onChange={(e) => setManual({ ...manual, personalNotes: e.target.value })} placeholder="Additional notes (team members, idea pitch, mentor contacts)..." className="w-full p-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs resize-none" />

            <div className="flex flex-wrap items-center gap-5 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={manual.trackOnDashboard} onChange={(e) => setManual({ ...manual, trackOnDashboard: e.target.checked })} className="accent-indigo-600" />
                Track on Dashboard
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={manual.isCollegeEvent} onChange={(e) => setManual({ ...manual, isCollegeEvent: e.target.checked })} className="accent-indigo-600" />
                College / Institution Event
              </label>
            </div>

            <button type="submit" disabled={savingManual} className="w-full h-10 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold flex items-center justify-center">
              {savingManual ? <Loader2 className="w-4 h-4 animate-spin" /> : manual.id ? "Update Hackathon" : "Add & Schedule Reminders"}
            </button>
          </form>
        </div>
      )}
    </AppShell>
  );
}

export default function MyHackathonsPage() {
  return (
    <Suspense fallback={<AppShell><div className="h-40 rounded-2xl bg-[var(--surface)] animate-pulse" /></AppShell>}>
      <MyHackathonsContent />
    </Suspense>
  );
}

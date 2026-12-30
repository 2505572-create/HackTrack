"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Megaphone, Plus, Upload, Eye, Bookmark, CheckCircle2, Clock, Loader2, X } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/components/toast-provider";
import { formatDate } from "@/lib/utils";
import { INDIAN_STATES } from "@/lib/geo";

interface Submission {
  id: string;
  title: string;
  organiserName: string;
  mode: string;
  city: string | null;
  status: string;
  adminNote: string | null;
  registrationDeadline: string | null;
  createdAt: string;
  hackathon: { id: string; slug: string; viewsCount: number; savesCount: number; verified: boolean; status: string } | null;
}

export default function OrganiserPage() {
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, totalViews: 0, totalSaves: 0 });
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState<"logo" | "banner" | null>(null);

  const [form, setForm] = useState({
    title: "",
    organiserName: "",
    description: "",
    mode: "OFFLINE",
    venue: "",
    city: "",
    state: "",
    country: "India",
    isFree: true,
    entryFee: "",
    startDate: "",
    endDate: "",
    registrationDeadline: "",
    prizePoolText: "",
    eligibility: "Open to all college students",
    minTeamSize: "2",
    maxTeamSize: "4",
    themes: "AI/ML, Web Development",
    isCollegeEvent: true,
    registrationUrl: "",
    websiteUrl: "",
    logoUrl: "",
    bannerUrl: "",
  });

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true);
    try {
      const res = await fetch("/api/organiser/submissions", { cache: "no-store" });
      if (res.ok) {
        const j = (await res.json()) as { submissions: Submission[]; stats: typeof stats };
        setSubmissions(j.submissions);
        setStats(j.stats);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading) void load();
  }, [authLoading, load]);

  const handleUpload = async (field: "logo" | "banner", file: File) => {
    setUploading(field);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        toast(data.error || "Upload failed", "error");
        return;
      }
      setForm((prev) => ({ ...prev, [field === "logo" ? "logoUrl" : "bannerUrl"]: data.url! }));
      toast(`${field === "logo" ? "Logo" : "Banner"} uploaded!`, "success");
    } finally {
      setUploading(null);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/organiser/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          organiserName: form.organiserName,
          description: form.description,
          mode: form.mode,
          venue: form.venue || undefined,
          city: form.city || undefined,
          state: form.state || undefined,
          country: form.country || "India",
          isFree: form.isFree,
          entryFee: form.entryFee || undefined,
          startDate: form.startDate ? new Date(form.startDate).toISOString() : null,
          endDate: form.endDate ? new Date(form.endDate).toISOString() : null,
          registrationDeadline: form.registrationDeadline ? new Date(form.registrationDeadline).toISOString() : null,
          prizePoolText: form.prizePoolText || undefined,
          eligibility: form.eligibility || undefined,
          minTeamSize: form.minTeamSize ? Number(form.minTeamSize) : null,
          maxTeamSize: form.maxTeamSize ? Number(form.maxTeamSize) : null,
          themes: form.themes.split(",").map((s) => s.trim()).filter(Boolean),
          isCollegeEvent: form.isCollegeEvent,
          registrationUrl: form.registrationUrl,
          websiteUrl: form.websiteUrl || null,
          logoUrl: form.logoUrl || null,
          bannerUrl: form.bannerUrl || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast(data.error || "Could not submit event", "error");
        return;
      }
      toast("Submitted for admin verification!", "success");
      setShowForm(false);
      void load();
    } finally {
      setSubmitting(false);
    }
  };

  if (!authLoading && !user) {
    return (
      <AppShell>
        <div className="max-w-lg mx-auto my-12 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center space-y-4">
          <Megaphone className="w-10 h-10 text-[var(--accent)] mx-auto" />
          <h1 className="text-xl font-bold">Organiser Portal</h1>
          <p className="text-sm text-[var(--fg-muted)]">
            Hosting a college hackathon, technical club event, or community buildathon? Sign in to list it directly on HackTrack and track views & saves.
          </p>
          <div className="flex justify-center gap-3">
            <Link href="/login" className="h-9 px-5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold inline-flex items-center">Sign in</Link>
            <Link href="/signup" className="h-9 px-5 rounded-lg border border-[var(--border)] text-xs font-semibold inline-flex items-center">Register as Organiser</Link>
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
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <Megaphone className="w-6 h-6 text-[var(--accent)]" /> Organiser Portal
            </h1>
            <p className="text-sm text-[var(--fg-muted)]">
              Submit college & community hackathons. Listings go live publicly after admin verification.
            </p>
          </div>
          <button
            onClick={() => setShowForm(true)}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold shrink-0"
          >
            <Plus className="w-4 h-4" /> Submit Hackathon
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Total Submissions", value: stats.total, icon: Megaphone },
            { label: "Pending Review", value: stats.pending, icon: Clock },
            { label: "Listing Views", value: stats.totalViews, icon: Eye },
            { label: "Total Saves", value: stats.totalSaves, icon: Bookmark },
          ].map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.label} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
                  <span>{s.label}</span>
                  <Icon className="w-4 h-4 text-[var(--accent)]" />
                </div>
                <div className="text-2xl font-bold mt-2">{s.value}</div>
              </div>
            );
          })}
        </div>

        {/* Submissions list */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--border)] font-semibold text-sm">
            Your Event Submissions
          </div>
          {loading ? (
            <div className="p-8 text-center text-xs text-[var(--fg-subtle)]">Loading...</div>
          ) : submissions.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-medium">No submissions yet</p>
              <p className="text-xs text-[var(--fg-subtle)]">Click &ldquo;Submit Hackathon&rdquo; to list your college or community event.</p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {submissions.map((sub) => (
                <div key={sub.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          sub.status === "APPROVED"
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                            : sub.status === "REJECTED"
                              ? "bg-rose-500/15 text-rose-600"
                              : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                        }`}
                      >
                        {sub.status}
                      </span>
                      <span className="text-xs text-[var(--fg-subtle)]">{sub.mode} · {sub.city || "Online"}</span>
                      <span className="text-xs text-[var(--fg-subtle)]">Deadline: {formatDate(sub.registrationDeadline)}</span>
                    </div>
                    <h3 className="font-semibold text-base">{sub.title}</h3>
                    <p className="text-xs text-[var(--fg-muted)]">{sub.organiserName}</p>
                    {sub.adminNote && (
                      <p className="text-xs text-amber-600 dark:text-amber-400 pt-1">Admin note: {sub.adminNote}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-4 text-xs shrink-0">
                    {sub.hackathon && (
                      <>
                        <span className="inline-flex items-center gap-1 text-[var(--fg-muted)]">
                          <Eye className="w-3.5 h-3.5" /> {sub.hackathon.viewsCount}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[var(--fg-muted)]">
                          <Bookmark className="w-3.5 h-3.5" /> {sub.hackathon.savesCount}
                        </span>
                        <Link
                          href={`/hackathons/${sub.hackathon.slug}`}
                          className="h-8 px-3 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)] inline-flex items-center gap-1 font-medium"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> View Live
                        </Link>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Submission Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={onSubmit} className="w-full max-w-2xl my-8 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-bold text-lg">Submit a Hackathon</h2>
                <p className="text-xs text-[var(--fg-subtle)]">Reviewed by admins before becoming publicly visible.</p>
              </div>
              <button type="button" onClick={() => setShowForm(false)}><X className="w-4 h-4" /></button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Hackathon Name *" className="h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />
              <input required value={form.organiserName} onChange={(e) => setForm({ ...form, organiserName: e.target.value })} placeholder="College / Club / Organiser *" className="h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />
            </div>

            <textarea required minLength={10} rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Full event description, tracks, schedule highlights *" className="w-full p-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs resize-none" />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })} className="h-9 px-2 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs">
                <option value="OFFLINE">Offline</option>
                <option value="ONLINE">Online</option>
                <option value="HYBRID">Hybrid</option>
              </select>
              <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="City" className="h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />
              <select value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="h-9 px-2 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs">
                <option value="">State</option>
                {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <input value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} placeholder="Campus / Venue" className="h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-[11px]">
              <label className="space-y-1">
                <span className="text-[var(--fg-subtle)]">Reg Deadline</span>
                <input type="date" value={form.registrationDeadline} onChange={(e) => setForm({ ...form, registrationDeadline: e.target.value })} className="w-full h-9 px-2 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />
              </label>
              <label className="space-y-1">
                <span className="text-[var(--fg-subtle)]">Start Date</span>
                <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="w-full h-9 px-2 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />
              </label>
              <label className="space-y-1">
                <span className="text-[var(--fg-subtle)]">End Date</span>
                <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className="w-full h-9 px-2 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />
              </label>
            </div>

            <div className="grid sm:grid-cols-3 gap-2.5">
              <input value={form.prizePoolText} onChange={(e) => setForm({ ...form, prizePoolText: e.target.value })} placeholder="Prize Pool (e.g. ₹2,50,000)" className="h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />
              <input value={form.themes} onChange={(e) => setForm({ ...form, themes: e.target.value })} placeholder="Themes (comma-separated)" className="h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs sm:col-span-2" />
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              <input required type="url" value={form.registrationUrl} onChange={(e) => setForm({ ...form, registrationUrl: e.target.value })} placeholder="Official Registration URL *" className="h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />
              <input type="url" value={form.websiteUrl} onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })} placeholder="Official Website URL (optional)" className="h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs" />
            </div>

            {/* Banner & Logo Upload */}
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <label className="flex items-center justify-between p-2.5 rounded-lg border border-dashed border-[var(--border)] cursor-pointer hover:bg-[var(--surface-muted)]">
                <span className="truncate">{form.bannerUrl ? "Banner uploaded ✓" : "Upload Banner (PNG/JPG/WebP)"}</span>
                {uploading === "banner" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4 text-[var(--fg-subtle)]" />}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleUpload("banner", e.target.files[0])} />
              </label>
              <label className="flex items-center justify-between p-2.5 rounded-lg border border-dashed border-[var(--border)] cursor-pointer hover:bg-[var(--surface-muted)]">
                <span className="truncate">{form.logoUrl ? "Logo uploaded ✓" : "Upload Logo (PNG/JPG/WebP)"}</span>
                {uploading === "logo" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4 text-[var(--fg-subtle)]" />}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleUpload("logo", e.target.files[0])} />
              </label>
            </div>

            <div className="flex items-center gap-5 text-xs">
              <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.isCollegeEvent} onChange={(e) => setForm({ ...form, isCollegeEvent: e.target.checked })} className="accent-indigo-600" /> College / University Event</label>
              <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.isFree} onChange={(e) => setForm({ ...form, isFree: e.target.checked })} className="accent-indigo-600" /> Free Entry</label>
            </div>

            <button type="submit" disabled={submitting} className="w-full h-10 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold flex items-center justify-center">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Submit for Verification"}
            </button>
          </form>
        </div>
      )}
    </AppShell>
  );
}

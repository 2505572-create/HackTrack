"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
  Bookmark,
  BookmarkCheck,
  Calendar,
  Clock,
  ExternalLink,
  Flag,
  Globe,
  MapPin,
  Trophy,
  Users,
  Bell,
  CheckCircle2,
  StickyNote,
  Loader2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/components/toast-provider";
import type { HackathonDTO } from "@/lib/hackathons";
import { formatDate, formatDateRange, formatDeadlineBadge, formatPrizeDisplay } from "@/lib/utils";

interface DetailResponse {
  hackathon: HackathonDTO;
  source: { name: string; type: string; baseUrl: string | null; termsNote: string | null } | null;
  registration: {
    trackingStatus: string;
    externalClickedAt: string | null;
    registeredAt: string | null;
    confirmationCode: string | null;
    teamName: string | null;
    teamMembers: Array<{ name: string; email?: string; role?: string }>;
    personalNotes: string | null;
  } | null;
  noteContent: string;
  reminders: Array<{ id: string; triggerType: string; channel: string; scheduledFor: string; status: string; message: string | null }>;
}

const TRACKING_STATUSES = [
  { value: "PLANNING", label: "Planning to Register" },
  { value: "REGISTERED", label: "Registered" },
  { value: "CONFIRMED", label: "Participation Confirmed" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "MISSED", label: "Missed" },
];

export default function HackathonDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const { user } = useAuth();
  const { toast } = useToast();

  const [data, setData] = useState<DetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [noteText, setNoteText] = useState("");
  const [teamName, setTeamName] = useState("");
  const [confirmCode, setConfirmCode] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState("INCORRECT_DATES");
  const [reportDetails, setReportDetails] = useState("");
  const [customReminderDate, setCustomReminderDate] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/hackathons/${slug}`, { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as DetailResponse;
        setData(json);
        setNoteText(json.noteContent || json.registration?.personalNotes || "");
        setTeamName(json.registration?.teamName || "");
        setConfirmCode(json.registration?.confirmationCode || "");
      }
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleSave = async () => {
    if (!data) return;
    if (!user) {
      toast("Sign in to save hackathons and enable deadline reminders.", "info");
      return;
    }
    const res = await fetch("/api/saved", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hackathonId: data.hackathon.id }),
    });
    if (res.ok) {
      const j = (await res.json()) as { saved: boolean };
      toast(j.saved ? "Saved & reminders scheduled!" : "Removed from saved.", "success");
      void load();
    }
  };

  const handleRegisterClick = async () => {
    if (!data) return;
    if (user) {
      await fetch("/api/tracking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hackathonId: data.hackathon.id, action: "external_click" }),
      });
      setShowConfirmModal(true);
    }
    window.open(data.hackathon.registrationUrl, "_blank", "noopener,noreferrer");
  };

  const updateTrackingStatus = async (status: string, code?: string) => {
    if (!data || !user) return;
    const res = await fetch("/api/tracking", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        hackathonId: data.hackathon.id,
        action: "update_status",
        trackingStatus: status,
        confirmationCode: code ?? confirmCode,
      }),
    });
    if (res.ok) {
      toast(`Status updated to ${status.toLowerCase()}.`, "success");
      setShowConfirmModal(false);
      void load();
    }
  };

  const savePersonalDetails = async () => {
    if (!data || !user) return;
    setSavingNote(true);
    try {
      await Promise.all([
        fetch("/api/notes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ hackathonId: data.hackathon.id, content: noteText }),
        }),
        fetch("/api/tracking", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            hackathonId: data.hackathon.id,
            action: "update_details",
            teamName,
            confirmationCode: confirmCode,
            personalNotes: noteText,
          }),
        }),
      ]);
      toast("Notes & team details saved.", "success");
    } finally {
      setSavingNote(false);
    }
  };

  const addCustomReminder = async () => {
    if (!data || !user || !customReminderDate) return;
    const res = await fetch("/api/reminders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        hackathonId: data.hackathon.id,
        triggerType: "CUSTOM",
        channel: user.profile?.reminderEmail ? "EMAIL" : "IN_APP",
        scheduledFor: new Date(customReminderDate).toISOString(),
        message: `Custom reminder for ${data.hackathon.title}`,
      }),
    });
    if (res.ok) {
      toast("Custom reminder scheduled!", "success");
      setCustomReminderDate("");
      void load();
    } else {
      const err = (await res.json()) as { error?: string };
      toast(err.error || "Could not schedule reminder", "error");
    }
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    const res = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hackathonId: data.hackathon.id, reason: reportReason, details: reportDetails }),
    });
    if (res.ok) {
      toast("Thanks! Report submitted for admin review.", "success");
      setShowReportModal(false);
      setReportDetails("");
    } else {
      toast("Please sign in to report listing issues.", "error");
    }
  };

  if (loading) {
    return (
      <AppShell>
        <div className="h-72 rounded-2xl bg-[var(--surface)] animate-pulse" />
      </AppShell>
    );
  }

  if (!data) {
    return (
      <AppShell>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-12 text-center">
          <h1 className="text-xl font-bold">Hackathon not found</h1>
          <Link href="/explore" className="mt-4 inline-flex items-center gap-1.5 text-sm text-[var(--accent)] hover:underline">
            <ArrowLeft className="w-4 h-4" /> Back to Explore
          </Link>
        </div>
      </AppShell>
    );
  }

  const h = data.hackathon;
  const deadline = formatDeadlineBadge(h.registrationDeadline);

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto space-y-6">
        <Link href="/explore" className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)]">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Explore
        </Link>

        {/* Hero Card */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
          <div className="relative h-48 sm:h-60 bg-[var(--surface-muted)]">
            {h.bannerUrl ? (
              <img src={h.bannerUrl} alt={h.title} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-indigo-600/25 via-violet-500/20 to-sky-500/25" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-white">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-md text-[11px] font-semibold">
                    Source: {h.sourcePlatform}
                  </span>
                  {h.verified ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/90 text-[11px] font-semibold">
                      <BadgeCheck className="w-3 h-3" /> Verified Listing
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-500/80 text-[11px] font-semibold">
                      Unverified / Community
                    </span>
                  )}
                  <span className="px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-md text-[11px] font-medium">
                    {h.mode}
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{h.title}</h1>
                <p className="text-sm text-white/85 mt-1">Organised by {h.organiserName}</p>
              </div>
            </div>
          </div>

          {/* Primary Action Bar */}
          <div className="p-4 sm:p-5 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={toggleSave}
                className={`inline-flex items-center gap-2 h-10 px-4 rounded-xl text-sm font-semibold border transition-colors ${
                  h.isSaved
                    ? "bg-indigo-600/10 border-indigo-500/40 text-[var(--accent)]"
                    : "border-[var(--border)] hover:bg-[var(--surface-muted)]"
                }`}
              >
                {h.isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                {h.isSaved ? "Saved" : "Save Hackathon"}
              </button>

              <button
                onClick={handleRegisterClick}
                className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold transition-colors shadow-sm"
              >
                Register Now
                <ExternalLink className="w-4 h-4" />
              </button>

              {h.websiteUrl && (
                <a
                  href={h.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-[var(--border)] hover:bg-[var(--surface-muted)] text-xs font-medium"
                >
                  Official Website <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            <button
              onClick={() => setShowReportModal(true)}
              className="inline-flex items-center gap-1.5 text-xs text-[var(--fg-subtle)] hover:text-rose-500 transition-colors"
            >
              <Flag className="w-3.5 h-3.5" /> Report incorrect info
            </button>
          </div>

          {/* Quick Info Grid */}
          <div className="p-4 sm:p-5 grid grid-cols-2 lg:grid-cols-4 gap-4 bg-[var(--surface-muted)]/40 text-sm">
            <div>
              <div className="text-[11px] text-[var(--fg-subtle)] flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Registration Deadline</div>
              <div className="font-semibold mt-1">{formatDate(h.registrationDeadline, user?.timezone)}</div>
              <div className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">{deadline.label}</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--fg-subtle)] flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> Event Dates</div>
              <div className="font-semibold mt-1">{formatDateRange(h.startDate, h.endDate, user?.timezone)}</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--fg-subtle)] flex items-center gap-1"><Trophy className="w-3.5 h-3.5" /> Prize Pool</div>
              <div className="font-semibold mt-1">{formatPrizeDisplay(h.prizePoolText, h.prizePoolUsd)}</div>
              <div className="text-[11px] text-[var(--fg-subtle)]">{h.isFree ? "Free entry" : h.entryFee || "Paid entry"}</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--fg-subtle)] flex items-center gap-1">
                {h.mode === "ONLINE" ? <Globe className="w-3.5 h-3.5" /> : <MapPin className="w-3.5 h-3.5" />}
                Location & Team
              </div>
              <div className="font-semibold mt-1 truncate">{h.mode === "ONLINE" ? "Online" : h.location || h.city || h.mode}</div>
              <div className="text-[11px] text-[var(--fg-subtle)] flex items-center gap-1">
                <Users className="w-3 h-3" />
                {h.minTeamSize || h.maxTeamSize ? `${h.minTeamSize ?? 1}–${h.maxTeamSize ?? "Any"} members` : "See official rules"}
              </div>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Left main column */}
          <div className="lg:col-span-2 space-y-6">
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
              <h2 className="text-base font-semibold mb-3">About this Hackathon</h2>
              <p className="text-sm text-[var(--fg-muted)] leading-relaxed whitespace-pre-line">{h.description}</p>

              {h.eligibility && (
                <div className="mt-5 pt-4 border-t border-[var(--border)]">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--fg-subtle)] mb-1">Eligibility</h3>
                  <p className="text-sm">{h.eligibility}</p>
                </div>
              )}

              <div className="mt-5 pt-4 border-t border-[var(--border)] flex flex-wrap gap-2">
                {Array.from(new Set(h.themes)).map((t, idx) => (
                  <span key={`theme-${t}-${idx}`} className="px-2.5 py-1 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-medium">
                    {t}
                  </span>
                ))}
                {Array.from(new Set(h.requiredSkills)).map((sk, idx) => (
                  <span key={`skill-${sk}-${idx}`} className="px-2.5 py-1 rounded-lg bg-[var(--surface-muted)] text-[var(--fg-muted)] text-xs">
                    {sk}
                  </span>
                ))}
              </div>
            </section>

            {h.faqs.length > 0 && (
              <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
                <h2 className="text-base font-semibold mb-4">Frequently Asked Questions</h2>
                <div className="space-y-4">
                  {h.faqs.map((faq, idx) => (
                    <div key={idx} className="pb-4 last:pb-0 border-b last:border-0 border-[var(--border)]">
                      <h3 className="text-sm font-semibold">{faq.question}</h3>
                      <p className="text-sm text-[var(--fg-muted)] mt-1 leading-relaxed">{faq.answer}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-xs text-[var(--fg-subtle)] flex flex-wrap items-center justify-between gap-2">
              <span>
                Original source: <strong className="text-[var(--fg)]">{h.sourcePlatform}</strong> · Last verified {formatDate(h.lastVerifiedAt)}
              </span>
              {h.detailsUrl && (
                <a href={h.detailsUrl} target="_blank" rel="noopener noreferrer" className="text-[var(--accent)] hover:underline inline-flex items-center gap-1">
                  Open source page <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>

          {/* Right Personal Tracking Sidebar */}
          <div className="space-y-5">
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[var(--accent)]" />
                My Tracking Status
              </h2>
              {user ? (
                <>
                  <p className="text-[11px] text-[var(--fg-subtle)] leading-snug">
                    Clicking &ldquo;Register Now&rdquo; never auto-marks you as registered. Update your status below after completing registration on {h.sourcePlatform}.
                  </p>
                  <select
                    value={data.registration?.trackingStatus || ""}
                    onChange={(e) => e.target.value && updateTrackingStatus(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs font-medium outline-none"
                  >
                    <option value="">Not tracked yet</option>
                    {TRACKING_STATUSES.map((st) => (
                      <option key={st.value} value={st.value}>{st.label}</option>
                    ))}
                  </select>

                  <div className="space-y-2.5 pt-2 border-t border-[var(--border)]">
                    <input
                      type="text"
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      placeholder="Team name (optional)"
                      className="w-full h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs outline-none"
                    />
                    <input
                      type="text"
                      value={confirmCode}
                      onChange={(e) => setConfirmCode(e.target.value)}
                      placeholder="Registration confirmation ID"
                      className="w-full h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs outline-none"
                    />
                    <label className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--fg-muted)] pt-1">
                      <StickyNote className="w-3.5 h-3.5" /> Personal Notes
                    </label>
                    <textarea
                      rows={4}
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Idea pitch, Discord link, teammates..."
                      className="w-full p-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs outline-none resize-none"
                    />
                    <button
                      onClick={savePersonalDetails}
                      disabled={savingNote}
                      className="w-full h-9 rounded-lg bg-[var(--fg)] text-[var(--bg)] text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      {savingNote ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Save Details & Notes"}
                    </button>
                  </div>
                </>
              ) : (
                <div className="text-xs text-[var(--fg-muted)] space-y-3">
                  <p>Sign in to track your registration status, team details, confirmation code, and personal notes.</p>
                  <Link href="/login" className="block text-center py-2 rounded-lg bg-[var(--accent)] text-white font-semibold">
                    Sign in
                  </Link>
                </div>
              )}
            </section>

            {/* Reminders box */}
            {user && (
              <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <Bell className="w-4 h-4 text-amber-500" />
                  Reminders ({data.reminders.length})
                </h2>
                {data.reminders.length > 0 && (
                  <ul className="space-y-2 text-xs">
                    {data.reminders.map((r) => (
                      <li key={r.id} className="p-2 rounded-lg bg-[var(--surface-muted)] flex items-start justify-between gap-2">
                        <div>
                          <div className="font-medium">{r.triggerType.replace(/_/g, " ")}</div>
                          <div className="text-[11px] text-[var(--fg-subtle)]">{formatDate(r.scheduledFor, user.timezone)} · {r.channel}</div>
                        </div>
                        <span className="text-[10px] font-semibold uppercase text-emerald-600 dark:text-emerald-400">{r.status}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex gap-2 pt-1">
                  <input
                    type="datetime-local"
                    value={customReminderDate}
                    onChange={(e) => setCustomReminderDate(e.target.value)}
                    className="flex-1 h-8 px-2 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-[11px] outline-none"
                  />
                  <button
                    onClick={addCustomReminder}
                    className="h-8 px-3 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold shrink-0"
                  >
                    Add
                  </button>
                </div>
              </section>
            )}
          </div>
        </div>
      </div>

      {/* Honest post-click confirmation modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between">
              <h3 className="font-bold text-base">Did you complete registration?</h3>
              <button onClick={() => setShowConfirmModal(false)}><X className="w-4 h-4 text-[var(--fg-subtle)]" /></button>
            </div>
            <p className="text-sm text-[var(--fg-muted)]">
              We opened the official <strong>{h.sourcePlatform}</strong> page in a new tab. To keep your tracking accurate, we&apos;ve marked this as <strong>Planning to Register</strong> — only confirm below once you actually finish registering.
            </p>
            <input
              type="text"
              value={confirmCode}
              onChange={(e) => setConfirmCode(e.target.value)}
              placeholder="Optional: confirmation / ticket ID"
              className="w-full h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-sm outline-none"
            />
            <div className="flex gap-2">
              <button
                onClick={() => updateTrackingStatus("REGISTERED", confirmCode)}
                className="flex-1 h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                Yes, I&apos;m Registered
              </button>
              <button
                onClick={() => setShowConfirmModal(false)}
                className="flex-1 h-9 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)] text-xs font-semibold"
              >
                Not yet, keep Planning
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={submitReport} className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between">
              <h3 className="font-bold text-base">Report incorrect information</h3>
              <button type="button" onClick={() => setShowReportModal(false)}><X className="w-4 h-4 text-[var(--fg-subtle)]" /></button>
            </div>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs"
            >
              <option value="INCORRECT_DATES">Incorrect dates or deadline</option>
              <option value="BROKEN_LINK">Broken registration link</option>
              <option value="DUPLICATE">Duplicate listing</option>
              <option value="WRONG_LOCATION">Wrong city/location</option>
              <option value="SCAM_OR_SPAM">Suspicious / spam</option>
              <option value="OTHER">Other</option>
            </select>
            <textarea
              required
              minLength={5}
              rows={3}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Describe what needs to be fixed..."
              className="w-full p-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs outline-none resize-none"
            />
            <button type="submit" className="w-full h-9 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">
              Submit Report
            </button>
          </form>
        </div>
      )}
    </AppShell>
  );
}

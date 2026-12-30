"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  BookmarkCheck,
  BadgeCheck,
  MapPin,
  Globe,
  Clock,
  Trophy,
  ExternalLink,
  Users,
  GraduationCap,
} from "lucide-react";
import type { HackathonDTO } from "@/lib/hackathons";
import { cn, formatDeadlineBadge, formatPrizeDisplay } from "@/lib/utils";
import { useAuth } from "./auth-provider";
import { useToast } from "./toast-provider";

const SOURCE_COLORS: Record<string, string> = {
  Devpost: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20",
  Unstop: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
  Devfolio: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20",
  "Organiser Portal": "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
};

interface HackathonCardProps {
  hackathon: HackathonDTO;
  onSaveChange?: (id: string, saved: boolean) => void;
  compact?: boolean;
}

export function HackathonCard({ hackathon, onSaveChange, compact = false }: HackathonCardProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [saved, setSaved] = useState(Boolean(hackathon.isSaved));
  const [busy, setBusy] = useState(false);

  const deadline = formatDeadlineBadge(hackathon.registrationDeadline);
  const sourceClass =
    SOURCE_COLORS[hackathon.sourcePlatform] ||
    "bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/20";

  const handleToggleSave = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      toast("Sign in to save hackathons and receive deadline reminders.", "info");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hackathonId: hackathon.id }),
      });
      if (res.ok) {
        const data = (await res.json()) as { saved: boolean };
        setSaved(data.saved);
        onSaveChange?.(hackathon.id, data.saved);
        toast(
          data.saved
            ? "Saved! Deadline reminders enabled automatically."
            : "Removed from saved hackathons.",
          "success"
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleExternalRegister = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (user) {
      // Record click honestly as PLANNING, never falsely marking as REGISTERED!
      void fetch("/api/tracking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hackathonId: hackathon.id, action: "external_click" }),
      });
      toast("Opening official registration page. Confirm manually in My Hackathons once registered.", "info");
    }
  };

  return (
    <article className="group flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)] hover:shadow-md transition-all duration-200 overflow-hidden">
      {/* Banner strip */}
      {!compact && (
        <Link href={`/hackathons/${hackathon.slug}`} className="relative h-28 bg-[var(--surface-muted)] overflow-hidden block">
          {hackathon.bannerUrl ? (
            <img
              src={hackathon.bannerUrl}
              alt={hackathon.title}
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-indigo-500/20 via-violet-500/15 to-sky-500/20 flex items-center justify-center">
              <span className="text-2xl font-bold text-indigo-500/40 tracking-tight">
                {hackathon.title.slice(0, 2).toUpperCase()}
              </span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />

          {/* Source & verification badges */}
          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 flex-wrap">
            <span className={cn("px-2 py-0.5 rounded-full text-[11px] font-semibold border backdrop-blur-md bg-[var(--surface)]/90", sourceClass)}>
              {hackathon.sourcePlatform}
            </span>
            {hackathon.verified ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-600/90 text-white backdrop-blur-md">
                <BadgeCheck className="w-3 h-3" /> Verified
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-black/55 text-white/90 backdrop-blur-md">
                Unverified
              </span>
            )}
          </div>

          <button
            onClick={handleToggleSave}
            disabled={busy}
            aria-label={saved ? "Remove from saved" : "Save hackathon"}
            className={cn(
              "absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-colors",
              saved
                ? "bg-indigo-600 text-white"
                : "bg-black/45 text-white hover:bg-indigo-600"
            )}
          >
            {saved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
          </button>

          {hackathon.isCollegeEvent && (
            <span className="absolute bottom-2 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/60 text-white text-[10px] font-medium backdrop-blur-sm">
              <GraduationCap className="w-3 h-3" /> College Event
            </span>
          )}
        </Link>
      )}

      {/* Body */}
      <div className="flex-1 p-4 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              href={`/hackathons/${hackathon.slug}`}
              className="font-semibold text-[15px] leading-snug line-clamp-2 hover:text-[var(--accent)] transition-colors"
            >
              {hackathon.title}
            </Link>
            <p className="text-xs text-[var(--fg-subtle)] truncate mt-0.5">{hackathon.organiserName}</p>
          </div>
          {compact && (
            <button
              onClick={handleToggleSave}
              disabled={busy}
              className={cn(
                "p-1.5 rounded-lg border transition-colors shrink-0",
                saved ? "bg-indigo-600 text-white border-indigo-600" : "border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-muted)]"
              )}
              aria-label="Save hackathon"
            >
              {saved ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>

        {/* Key metadata pills */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[var(--fg-muted)]">
          <span className="inline-flex items-center gap-1">
            {hackathon.mode === "ONLINE" ? (
              <Globe className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <MapPin className="w-3.5 h-3.5 text-indigo-500" />
            )}
            <span className="truncate max-w-[160px]">
              {hackathon.mode === "ONLINE" ? "Online" : hackathon.city || hackathon.location || hackathon.mode}
            </span>
          </span>

          <span className="inline-flex items-center gap-1">
            <Trophy className="w-3.5 h-3.5 text-amber-500" />
            <span className="font-medium text-[var(--fg)]">
              {formatPrizeDisplay(hackathon.prizePoolText, hackathon.prizePoolUsd)}
            </span>
          </span>

          {(hackathon.minTeamSize || hackathon.maxTeamSize) && (
            <span className="inline-flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-[var(--fg-subtle)]" />
              {hackathon.minTeamSize && hackathon.maxTeamSize && hackathon.minTeamSize !== hackathon.maxTeamSize
                ? `${hackathon.minTeamSize}–${hackathon.maxTeamSize}`
                : hackathon.maxTeamSize || hackathon.minTeamSize}
            </span>
          )}
        </div>

        {/* Theme chips */}
        {hackathon.themes.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {Array.from(new Set(hackathon.themes)).slice(0, 3).map((theme, idx) => (
              <span
                key={`card-theme-${theme}-${idx}`}
                className="px-2 py-0.5 rounded-md bg-[var(--surface-muted)] text-[11px] text-[var(--fg-muted)] truncate max-w-[130px]"
              >
                {theme}
              </span>
            ))}
          </div>
        )}

        {/* Footer actions */}
        <div className="mt-auto pt-3 border-t border-[var(--border)] flex items-center justify-between gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-md",
              deadline.tone === "urgent" && "bg-rose-500/10 text-rose-600 dark:text-rose-400",
              deadline.tone === "soon" && "bg-amber-500/10 text-amber-700 dark:text-amber-400",
              deadline.tone === "normal" && "bg-[var(--surface-muted)] text-[var(--fg-muted)]",
              deadline.tone === "closed" && "bg-slate-500/10 text-slate-500",
              deadline.tone === "tba" && "bg-[var(--surface-muted)] text-[var(--fg-subtle)]"
            )}
          >
            <Clock className="w-3 h-3" />
            {deadline.label}
          </span>

          <div className="flex items-center gap-1.5">
            {hackathon.distanceKm !== null && hackathon.distanceKm !== undefined && (
              <span className="text-[11px] text-[var(--fg-subtle)] mr-1">{hackathon.distanceKm} km</span>
            )}
            <a
              href={hackathon.registrationUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleExternalRegister}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium transition-colors"
            >
              Register
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}

export function HackathonCardSkeleton() {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden animate-pulse">
      <div className="h-28 bg-[var(--surface-muted)]" />
      <div className="p-4 space-y-3">
        <div className="h-4 bg-[var(--surface-muted)] rounded w-3/4" />
        <div className="h-3 bg-[var(--surface-muted)] rounded w-1/2" />
        <div className="flex gap-2">
          <div className="h-5 w-16 bg-[var(--surface-muted)] rounded" />
          <div className="h-5 w-20 bg-[var(--surface-muted)] rounded" />
        </div>
        <div className="pt-3 border-t border-[var(--border)] flex justify-between">
          <div className="h-6 w-20 bg-[var(--surface-muted)] rounded" />
          <div className="h-7 w-20 bg-[var(--surface-muted)] rounded" />
        </div>
      </div>
    </div>
  );
}

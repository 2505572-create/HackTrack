"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { GraduationCap, Plus, FileUp, Calendar, Loader2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { HackathonCard, HackathonCardSkeleton } from "@/components/hackathon-card";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/components/toast-provider";
import type { HackathonDTO } from "@/lib/hackathons";

export default function KiitHackathonsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState<HackathonDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"all" | "tracked" | "deadlines">("all");
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/hackathons/kiit", { cache: "no-store" });
      if (res.ok) {
        const j = (await res.json()) as { items: HackathonDTO[] };
        setItems(j.items);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, user?.id]);

  const filtered = items.filter((h) => {
    if (tab === "tracked") return Boolean(h.trackingStatus) || Boolean(h.isSaved);
    if (tab === "deadlines") return Boolean(h.registrationDeadline || h.proposalDeadline);
    return true;
  });

  const handleQuickBrochure = async (file: File) => {
    if (!user) {
      toast("Sign in to upload a KIIT hackathon brochure.", "info");
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("preset", "kiit");
      const res = await fetch("/api/hackathons/brochure", { method: "POST", body: fd });
      const data = (await res.json()) as {
        hackathon?: { title: string };
        error?: string;
      };
      if (!res.ok || !data.hackathon) {
        toast(data.error || "Failed to process brochure", "error");
        return;
      }
      toast(`Added "${data.hackathon.title}" to KIIT Hackathons & your tracker!`, "success");
      void load();
    } finally {
      setUploading(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Hero Header */}
        <div className="rounded-2xl border border-[var(--border)] bg-gradient-to-br from-emerald-500/10 via-[var(--surface)] to-indigo-500/10 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-xs font-semibold">
              <GraduationCap className="w-3.5 h-3.5" /> KIIT University · Bhubaneswar
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">KIIT Hackathons Only</h1>
            <p className="text-sm text-[var(--fg-muted)] max-w-2xl">
              Dedicated hub for KIIT campus hackathons, society buildathons (MSC, GDG/GDSC, GFG, E-Cell, FED, IEEE, ACM), and your manually tracked KIIT events.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-xs font-semibold cursor-pointer">
              {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileUp className="w-3.5 h-3.5 text-emerald-500" />}
              Upload KIIT Brochure
              <input
                type="file"
                accept="application/pdf,image/*"
                className="hidden"
                disabled={uploading}
                onChange={(e) => e.target.files?.[0] && handleQuickBrochure(e.target.files[0])}
              />
            </label>
            <Link
              href="/my-hackathons?preset=kiit"
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Add KIIT Event
            </Link>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2">
          {[
            { id: "all" as const, label: `All KIIT Events (${items.length})` },
            { id: "tracked" as const, label: "My Tracked KIIT Events" },
            { id: "deadlines" as const, label: "With Deadlines" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                tab === t.id
                  ? "bg-[var(--accent)] text-white"
                  : "bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-muted)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* List */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <HackathonCardSkeleton key={i} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-10 text-center space-y-3">
            <Calendar className="w-9 h-9 text-emerald-500 mx-auto" />
            <h2 className="font-semibold text-base">No KIIT hackathons listed in this view yet</h2>
            <p className="text-xs text-[var(--fg-muted)] max-w-md mx-auto">
              Got a KIIT society poster or PDF brochure on WhatsApp? Upload the brochure above to automatically extract details and add it to your tracker!
            </p>
            <div className="flex justify-center gap-2 pt-1">
              <Link
                href="/my-hackathons?preset=kiit"
                className="h-9 px-4 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Add KIIT Hackathon
              </Link>
              <Link
                href="/organiser"
                className="h-9 px-4 rounded-lg border border-[var(--border)] text-xs font-semibold inline-flex items-center"
              >
                Submit as KIIT Organiser
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((h) => (
              <HackathonCard key={h.id} hackathon={h} />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal, X, ChevronLeft, ChevronRight } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { HackathonCard, HackathonCardSkeleton } from "@/components/hackathon-card";
import type { HackathonDTO } from "@/lib/hackathons";
import { INTEREST_OPTIONS } from "@/lib/utils";
import { INDIAN_STATES, KNOWN_CITIES } from "@/lib/geo";

function ExploreContent() {
  const router = useRouter();
  const params = useSearchParams();

  const [q, setQ] = useState(params.get("q") || "");
  const [city, setCity] = useState(params.get("city") || "");
  const [state, setState] = useState(params.get("state") || "");
  const [country, setCountry] = useState(params.get("country") || "");
  const [mode, setMode] = useState(params.get("mode") || "");
  const [free, setFree] = useState(params.get("free") || "");
  const [minPrize, setMinPrize] = useState(params.get("minPrize") || "");
  const [deadlineDays, setDeadlineDays] = useState(params.get("deadlineDays") || "");
  const [domain, setDomain] = useState(params.get("domain") || "");
  const [difficulty, setDifficulty] = useState(params.get("difficulty") || "");
  const [source, setSource] = useState(params.get("source") || "");
  const [verifiedOnly, setVerifiedOnly] = useState(params.get("verified") === "true");
  const [collegeOnly, setCollegeOnly] = useState(params.get("college") === "true");
  const [sort, setSort] = useState(params.get("sort") || "newest");
  const [page, setPage] = useState(Number(params.get("page") || 1));

  const [items, setItems] = useState<HackathonDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(true);

  const fetchList = useCallback(async () => {
    setLoading(true);
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (city) sp.set("city", city);
    if (state) sp.set("state", state);
    if (country) sp.set("country", country);
    if (mode) sp.set("mode", mode);
    if (free) sp.set("free", free);
    if (minPrize) sp.set("minPrize", minPrize);
    if (deadlineDays) sp.set("deadlineDays", deadlineDays);
    if (domain) sp.set("domain", domain);
    if (difficulty) sp.set("difficulty", difficulty);
    if (source) sp.set("source", source);
    if (verifiedOnly) sp.set("verified", "true");
    if (collegeOnly) sp.set("college", "true");
    if (sort) sp.set("sort", sort);
    sp.set("page", String(page));

    router.replace(`/explore?${sp.toString()}`, { scroll: false });

    try {
      const res = await fetch(`/api/hackathons?${sp.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          items: HackathonDTO[];
          total: number;
          totalPages: number;
        };
        setItems(data.items);
        setTotal(data.total);
        setTotalPages(data.totalPages);
      }
    } finally {
      setLoading(false);
    }
  }, [q, city, state, country, mode, free, minPrize, deadlineDays, domain, difficulty, source, verifiedOnly, collegeOnly, sort, page, router]);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchList();
    }, 180);
    return () => clearTimeout(t);
  }, [fetchList]);

  const clearAll = () => {
    setQ(""); setCity(""); setState(""); setCountry(""); setMode(""); setFree("");
    setMinPrize(""); setDeadlineDays(""); setDomain(""); setDifficulty("");
    setSource(""); setVerifiedOnly(false); setCollegeOnly(false); setSort("newest"); setPage(1);
  };

  const activeFilterCount = [city, state, country, mode, free, minPrize, deadlineDays, domain, difficulty, source, verifiedOnly ? "1" : "", collegeOnly ? "1" : ""].filter(Boolean).length;

  return (
    <AppShell>
      <div className="space-y-5">
        {/* Title bar */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Explore Hackathons</h1>
            <p className="text-sm text-[var(--fg-muted)] mt-0.5">
              {loading ? "Searching live index..." : `${total} live hackathons matching your filters`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={sort}
              onChange={(e) => { setSort(e.target.value); setPage(1); }}
              className="h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium outline-none"
            >
              <option value="newest">Sort: Newest</option>
              <option value="deadline">Sort: Deadline Approaching</option>
              <option value="prize">Sort: Highest Prize Pool</option>
              <option value="popular">Sort: Most Popular</option>
              <option value="relevant">Sort: Most Relevant</option>
              <option value="nearest">Sort: Nearest Location</option>
            </select>
            <button
              onClick={() => setShowFilters((v) => !v)}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-xs font-medium"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Filters
              {activeFilterCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[var(--accent)] text-white text-[10px]">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Search + Filter Panel */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              placeholder="Search by title, college, organiser, theme (AI, Web3, FinTech, Robotics)..."
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] focus:bg-[var(--surface)] focus:border-[var(--accent)] text-sm outline-none"
            />
          </div>

          {showFilters && (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                <select value={mode} onChange={(e) => { setMode(e.target.value); setPage(1); }} className="h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs outline-none">
                  <option value="">All modes</option>
                  <option value="ONLINE">Online</option>
                  <option value="OFFLINE">Offline</option>
                  <option value="HYBRID">Hybrid</option>
                </select>

                <select value={city} onChange={(e) => { setCity(e.target.value); setPage(1); }} className="h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs outline-none">
                  <option value="">All cities</option>
                  {KNOWN_CITIES.map((c) => (
                    <option key={c.city} value={c.city}>{c.city}</option>
                  ))}
                </select>

                <select value={state} onChange={(e) => { setState(e.target.value); setPage(1); }} className="h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs outline-none">
                  <option value="">All states</option>
                  {INDIAN_STATES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>

                <select value={country} onChange={(e) => { setCountry(e.target.value); setPage(1); }} className="h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs outline-none">
                  <option value="">All countries</option>
                  <option value="India">India</option>
                  <option value="United States">United States</option>
                  <option value="United Kingdom">United Kingdom</option>
                  <option value="Singapore">Singapore</option>
                  <option value="Germany">Germany</option>
                </select>

                <select value={domain} onChange={(e) => { setDomain(e.target.value); setPage(1); }} className="h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs outline-none">
                  <option value="">All domains</option>
                  {INTEREST_OPTIONS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>

                <select value={source} onChange={(e) => { setSource(e.target.value); setPage(1); }} className="h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs outline-none">
                  <option value="">All sources</option>
                  <option value="Devpost">Devpost</option>
                  <option value="Unstop">Unstop</option>
                  <option value="Devfolio">Devfolio</option>
                  <option value="Organiser Portal">Organiser Portal</option>
                </select>

                <select value={free} onChange={(e) => { setFree(e.target.value); setPage(1); }} className="h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs outline-none">
                  <option value="">Free & Paid</option>
                  <option value="true">Free only</option>
                  <option value="false">Paid only</option>
                </select>

                <select value={difficulty} onChange={(e) => { setDifficulty(e.target.value); setPage(1); }} className="h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs outline-none">
                  <option value="">Any level</option>
                  <option value="BEGINNER">Beginner-friendly</option>
                  <option value="INTERMEDIATE">Intermediate</option>
                  <option value="ADVANCED">Advanced</option>
                </select>

                <select value={deadlineDays} onChange={(e) => { setDeadlineDays(e.target.value); setPage(1); }} className="h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs outline-none">
                  <option value="">Any deadline</option>
                  <option value="3">Closing in 3 days</option>
                  <option value="7">Closing in 7 days</option>
                  <option value="14">Closing in 14 days</option>
                  <option value="30">Closing in 30 days</option>
                </select>

                <select value={minPrize} onChange={(e) => { setMinPrize(e.target.value); setPage(1); }} className="h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs outline-none">
                  <option value="">Any prize pool</option>
                  <option value="500">$500+ (~₹40k+)</option>
                  <option value="1000">$1,000+ (~₹80k+)</option>
                  <option value="5000">$5,000+ (~₹4L+)</option>
                  <option value="10000">$10,000+</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={verifiedOnly}
                      onChange={(e) => { setVerifiedOnly(e.target.checked); setPage(1); }}
                      className="rounded accent-indigo-600"
                    />
                    Verified only
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={collegeOnly}
                      onChange={(e) => { setCollegeOnly(e.target.checked); setPage(1); }}
                      className="rounded accent-indigo-600"
                    />
                    College & University events
                  </label>
                </div>

                {activeFilterCount > 0 && (
                  <button
                    onClick={clearAll}
                    className="inline-flex items-center gap-1 text-xs font-medium text-rose-500 hover:underline"
                  >
                    <X className="w-3.5 h-3.5" /> Clear filters
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Results grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 9 }).map((_, i) => (
              <HackathonCardSkeleton key={i} />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-12 text-center">
            <h3 className="font-semibold text-base">No hackathons match these filters</h3>
            <p className="text-sm text-[var(--fg-muted)] mt-1">Try widening your city, mode, or domain filters.</p>
            <button onClick={clearAll} className="mt-4 h-9 px-4 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold">
              Reset all filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {items.map((h) => (
              <HackathonCard key={h.id} hackathon={h} />
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" /> Prev
            </button>
            <span className="text-xs text-[var(--fg-muted)] px-3">
              Page {page} of {totalPages}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium disabled:opacity-40"
            >
              Next <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function ExplorePage() {
  return (
    <Suspense fallback={<AppShell><div className="h-40 rounded-2xl bg-[var(--surface)] animate-pulse" /></AppShell>}>
      <ExploreContent />
    </Suspense>
  );
}

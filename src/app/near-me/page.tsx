"use client";

import dynamic from "next/dynamic";
import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { MapPin, GraduationCap, Users, Globe, Map as MapIcon, Plus } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { HackathonCard, HackathonCardSkeleton } from "@/components/hackathon-card";
import { useAuth } from "@/components/auth-provider";
import type { HackathonDTO } from "@/lib/hackathons";

const NearMeMap = dynamic(() => import("@/components/near-me-map").then((m) => m.NearMeMap), {
  ssr: false,
  loading: () => <div className="h-[400px] rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] animate-pulse" />,
});

interface NearMeResponse {
  selectedCity: string;
  selectedState: string | null;
  center: { lat: number; lng: number };
  availableCities: Array<{ city: string; state: string; country: string }>;
  sections: {
    collegeInCity: HackathonDTO[];
    communityInCity: HackathonDTO[];
    nearbyState: HackathonDTO[];
    allInCity: HackathonDTO[];
    onlineAccessible: HackathonDTO[];
  };
  mapMarkers: HackathonDTO[];
}

function NearMeContent() {
  const { user } = useAuth();
  const params = useSearchParams();
  const [city, setCity] = useState(params.get("city") || user?.profile?.city || "Bengaluru");
  const [customCity, setCustomCity] = useState("");
  const [data, setData] = useState<NearMeResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadCity = useCallback(async (target: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/hackathons/near-me?city=${encodeURIComponent(target)}`, { cache: "no-store" });
      if (res.ok) {
        setData((await res.json()) as NearMeResponse);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCity(city);
  }, [city, loadCity]);

  const popularCities = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Pune", "Chennai", "Kolkata", "Kochi", "Jaipur", "Ahmedabad"];

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
              <MapPin className="w-6 h-6 text-[var(--accent)]" />
              Near {data?.selectedCity || city}
            </h1>
            <p className="text-sm text-[var(--fg-muted)] mt-1">
              Discover college hackathons, local developer communities, regional events, and online challenges accessible from your city.
            </p>
          </div>
          <Link
            href="/organiser"
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> Submit Your College Event
          </Link>
        </div>

        {/* City Selector */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            {popularCities.map((c) => (
              <button
                key={c}
                onClick={() => setCity(c)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  city.toLowerCase() === c.toLowerCase()
                    ? "bg-[var(--accent)] text-white border-[var(--accent)]"
                    : "border-[var(--border)] hover:bg-[var(--surface-muted)] text-[var(--fg-muted)]"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (customCity.trim()) setCity(customCity.trim());
            }}
            className="flex gap-2 max-w-sm"
          >
            <input
              type="text"
              value={customCity}
              onChange={(e) => setCustomCity(e.target.value)}
              placeholder="Or enter any city (e.g. Vellore, Singapore)..."
              className="flex-1 h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-xs outline-none"
            />
            <button type="submit" className="h-9 px-3.5 rounded-lg bg-[var(--fg)] text-[var(--bg)] text-xs font-semibold">
              Go
            </button>
          </form>
        </div>

        {/* Interactive OpenStreetMap */}
        {data && (
          <div className="space-y-2">
            <h2 className="text-sm font-semibold flex items-center gap-1.5">
              <MapIcon className="w-4 h-4 text-[var(--accent)]" /> Offline Venue Map
            </h2>
            <NearMeMap center={data.center} markers={data.mapMarkers} />
          </div>
        )}

        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, i) => <HackathonCardSkeleton key={i} />)}
          </div>
        )}

        {!loading && data && (
          <div className="space-y-8">
            <section className="space-y-3">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-emerald-500" />
                College & University Hackathons in {data.selectedCity} ({data.sections.collegeInCity.length})
              </h2>
              {data.sections.collegeInCity.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {data.sections.collegeInCity.map((h) => <HackathonCard key={h.id} hackathon={h} />)}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--fg-muted)]">
                  No college events specifically tagged for {data.selectedCity} right now. Student clubs can{" "}
                  <Link href="/organiser" className="text-[var(--accent)] underline">submit their event directly</Link>.
                </div>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <Users className="w-5 h-5 text-amber-500" />
                Local Community & Developer Events ({data.sections.communityInCity.length})
              </h2>
              {data.sections.communityInCity.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {data.sections.communityInCity.map((h) => <HackathonCard key={h.id} hackathon={h} />)}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-5 text-xs text-[var(--fg-subtle)]">
                  Check nearby regional events or online hackathons below.
                </div>
              )}
            </section>

            {data.sections.nearbyState.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-indigo-500" />
                  Regional & State-Level ({data.selectedState || "Nearby"}) ({data.sections.nearbyState.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {data.sections.nearbyState.slice(0, 9).map((h) => <HackathonCard key={h.id} hackathon={h} />)}
                </div>
              </section>
            )}

            <section className="space-y-3">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <Globe className="w-5 h-5 text-sky-500" />
                Online Hackathons Accessible from {data.selectedCity}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {data.sections.onlineAccessible.map((h) => <HackathonCard key={h.id} hackathon={h} />)}
              </div>
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function NearMePage() {
  return (
    <Suspense fallback={<AppShell><div className="h-40 rounded-2xl bg-[var(--surface)] animate-pulse" /></AppShell>}>
      <NearMeContent />
    </Suspense>
  );
}

import Link from "next/link";
import {
  ArrowRight,
  Zap,
  ShieldCheck,
  MapPin,
  Bell,
  Calendar,
  Compass,
  BookmarkCheck,
  CheckCircle2,
  Globe,
} from "lucide-react";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [totalActive, collegeCount, sources] = await Promise.all([
    prisma.hackathon.count({ where: { isPublic: true, status: { in: ["UPCOMING", "ONGOING"] } } }),
    prisma.hackathon.count({ where: { isPublic: true, isCollegeEvent: true, status: { in: ["UPCOMING", "ONGOING"] } } }),
    prisma.eventSource.findMany({ where: { enabled: true }, select: { name: true, status: true } }),
  ]);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-sm">
              <Zap className="w-4 h-4 text-white" strokeWidth={2.5} />
            </div>
            <span className="font-bold text-lg tracking-tight">HackTrack</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm text-[var(--fg-muted)]">
            <Link href="/explore" className="hover:text-[var(--fg)] transition-colors">Explore</Link>
            <Link href="/near-me" className="hover:text-[var(--fg)] transition-colors">Near Me</Link>
            <Link href="/calendar" className="hover:text-[var(--fg)] transition-colors">Calendar</Link>
            <Link href="/organiser" className="hover:text-[var(--fg)] transition-colors">For Organisers</Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link href="/login" className="text-sm font-medium text-[var(--fg-muted)] hover:text-[var(--fg)] px-3 py-1.5">
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold transition-colors shadow-sm"
            >
              Get Started
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.12),transparent_60%)] pointer-events-none" />
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-20 pb-16 text-center relative">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--fg-muted)] mb-6 shadow-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            {totalActive} live hackathons indexed across {sources.length} active sources
          </div>

          <h1 className="text-4xl sm:text-6xl font-bold tracking-tight leading-[1.08] max-w-4xl mx-auto">
            Never miss a hackathon{" "}
            <span className="bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-500 bg-clip-text text-transparent">
              or registration deadline
            </span>{" "}
            again.
          </h1>

          <p className="mt-6 text-base sm:text-lg text-[var(--fg-muted)] max-w-2xl mx-auto leading-relaxed">
            HackTrack unifies live listings from Devpost, Unstop, Devfolio, and verified college organisers
            across India and worldwide — with city-based discovery, honest registration tracking, calendar
            planning, and smart reminders in one clean dashboard.
          </p>

          <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/dashboard"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold shadow-sm transition-all"
            >
              Open Dashboard
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/explore"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-sm font-semibold transition-all"
            >
              <Compass className="w-4 h-4" />
              Browse {totalActive} Live Events
            </Link>
          </div>

          {/* Workflow strip */}
          <div className="mt-12 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs font-medium text-[var(--fg-subtle)]">
            {["Discover", "Explore", "Save", "Register", "Track", "Get Reminded", "Participate", "Win"].map(
              (step, idx, arr) => (
                <span key={step} className="inline-flex items-center gap-3">
                  <span className="px-2.5 py-1 rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)]">
                    {step}
                  </span>
                  {idx < arr.length - 1 && <span className="opacity-40">→</span>}
                </span>
              )
            )}
          </div>
        </div>
      </section>

      {/* Live Metrics Band */}
      <section className="border-y border-[var(--border)] bg-[var(--surface)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          <div>
            <div className="text-3xl font-bold tracking-tight text-[var(--accent)]">{totalActive}</div>
            <div className="text-xs text-[var(--fg-subtle)] mt-1 font-medium">Live Active Hackathons</div>
          </div>
          <div>
            <div className="text-3xl font-bold tracking-tight">{collegeCount}</div>
            <div className="text-xs text-[var(--fg-subtle)] mt-1 font-medium">College & Campus Events</div>
          </div>
          <div>
            <div className="text-3xl font-bold tracking-tight">{sources.length}</div>
            <div className="text-xs text-[var(--fg-subtle)] mt-1 font-medium">Connected Sources</div>
          </div>
          <div>
            <div className="text-3xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">0</div>
            <div className="text-xs text-[var(--fg-subtle)] mt-1 font-medium">Fake or Placeholder Listings</div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Built for students, clubs & serious builders
          </h2>
          <p className="mt-3 text-sm text-[var(--fg-muted)]">
            Every feature solves a real friction point — no dead links, no fake registrations, no juggling 10 WhatsApp groups.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            {
              icon: Globe,
              title: "Multi-Source Live Ingestion",
              desc: "Continuous API sync from Devpost, Unstop, and Devfolio with automated deduplication and expiry archiving.",
            },
            {
              icon: MapPin,
              title: "City & College Discovery",
              desc: "Pick Bengaluru, Mumbai, Delhi, Hyderabad, Pune, or any city to explore local colleges on an interactive OpenStreetMap.",
            },
            {
              icon: BookmarkCheck,
              title: "Honest Registration Tracking",
              desc: "Saving and registering are strictly separated. Track Saved, Planning, Registered, Confirmed, Completed, and Missed.",
            },
            {
              icon: Bell,
              title: "Timezone-Aware Reminders",
              desc: "Get in-app, email, and optional browser push alerts 7 days, 1 day, and the day registration closes.",
            },
            {
              icon: Calendar,
              title: "Unified Deadline Calendar",
              desc: "See every registration cutoff and hackathon weekend side by side with click-to-inspect details.",
            },
            {
              icon: ShieldCheck,
              title: "Organiser & Admin Review",
              desc: "Colleges submit events directly via the Organiser Portal. Admins verify, flag duplicates, and approve listings.",
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 hover:border-[var(--border-strong)] transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-base">{feat.title}</h3>
                <p className="mt-2 text-sm text-[var(--fg-muted)] leading-relaxed">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Sources transparency strip */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-20 w-full">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-2">
              <CheckCircle2 className="w-4 h-4" /> Verified Source Attribution
            </div>
            <h3 className="text-xl font-bold tracking-tight">Every listing links back to the official page</h3>
            <p className="text-sm text-[var(--fg-muted)] mt-1 max-w-xl">
              HackTrack never bypasses logins or CAPTCHAs. Live sources currently syncing: Devpost, Unstop,
              Devfolio, and verified Organiser Portal submissions.
            </p>
          </div>
          <Link
            href="/explore"
            className="shrink-0 inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[var(--fg)] text-[var(--bg)] text-sm font-semibold hover:opacity-90 transition-opacity"
          >
            Explore Live Feed
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      <footer className="mt-auto border-t border-[var(--border)] bg-[var(--surface)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--fg-subtle)]">
          <span>HackTrack — Centralized Hackathon Discovery & Tracking</span>
          <div className="flex items-center gap-5">
            <Link href="/explore" className="hover:text-[var(--fg)]">Explore</Link>
            <Link href="/near-me" className="hover:text-[var(--fg)]">Near Me</Link>
            <Link href="/organiser" className="hover:text-[var(--fg)]">Organisers</Link>
            <Link href="/login" className="hover:text-[var(--fg)]">Sign in</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

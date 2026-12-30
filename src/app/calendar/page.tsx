"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Calendar as CalIcon, ExternalLink } from "lucide-react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";

interface CalendarEvent {
  id: string;
  hackathonId: string;
  slug: string;
  title: string;
  type: "DEADLINE" | "START" | "END";
  date: string;
  mode: string;
  sourcePlatform: string;
  location: string | null;
  registrationUrl: string;
}

export default function CalendarPage() {
  const { user } = useAuth();
  const [month, setMonth] = useState(new Date());
  const [scope, setScope] = useState<"all" | "mine">("mine");
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [selectedDay, setSelectedDay] = useState<Date | null>(new Date());

  useEffect(() => {
    fetch(`/api/calendar?scope=${scope}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j: { events?: CalendarEvent[] }) => setEvents(j.events ?? []));
  }, [scope, user?.id]);

  const days = useMemo(() => {
    return eachDayOfInterval({
      start: startOfWeek(startOfMonth(month)),
      end: endOfWeek(endOfMonth(month)),
    });
  }, [month]);

  const dayEvents = (day: Date) => events.filter((ev) => isSameDay(new Date(ev.date), day));
  const selectedEvents = selectedDay ? dayEvents(selectedDay) : [];

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <CalIcon className="w-6 h-6 text-[var(--accent)]" /> Hackathon Calendar
            </h1>
            <p className="text-sm text-[var(--fg-muted)]">Deadlines and event dates across all hackathons or just yours.</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface)] p-0.5 text-xs font-medium">
              <button onClick={() => setScope("all")} className={`px-3 py-1.5 rounded-md ${scope === "all" ? "bg-[var(--accent)] text-white" : "text-[var(--fg-muted)]"}`}>
                All Live
              </button>
              <button onClick={() => setScope("mine")} className={`px-3 py-1.5 rounded-md ${scope === "mine" ? "bg-[var(--accent)] text-white" : "text-[var(--fg-muted)]"}`}>
                My Hackathons
              </button>
            </div>
            <button onClick={() => setMonth(subMonths(month, 1))} className="p-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)]">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-semibold min-w-[125px] text-center">{format(month, "MMMM yyyy")}</span>
            <button onClick={() => setMonth(addMonths(month, 1))} className="p-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)]">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-5">
          {/* Month Grid */}
          <div className="lg:col-span-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            <div className="grid grid-cols-7 border-b border-[var(--border)] bg-[var(--surface-muted)] text-[11px] font-semibold text-[var(--fg-subtle)]">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d} className="p-2.5 text-center">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {days.map((day) => {
                const evs = dayEvents(day);
                const isSelected = selectedDay && isSameDay(day, selectedDay);
                const inMonth = isSameMonth(day, month);
                return (
                  <button
                    key={day.toISOString()}
                    onClick={() => setSelectedDay(day)}
                    className={`min-h-[82px] p-1.5 border-b border-r border-[var(--border)] text-left flex flex-col gap-1 transition-colors hover:bg-[var(--surface-muted)] ${
                      !inMonth ? "opacity-35" : ""
                    } ${isSelected ? "ring-2 ring-inset ring-[var(--accent)] bg-[var(--accent-soft)]/50" : ""}`}
                  >
                    <span className={`text-xs font-semibold ${isSameDay(day, new Date()) ? "w-5 h-5 rounded-full bg-[var(--accent)] text-white inline-flex items-center justify-center" : ""}`}>
                      {format(day, "d")}
                    </span>
                    <div className="space-y-0.5 overflow-hidden">
                      {evs.slice(0, 2).map((ev) => (
                        <div
                          key={ev.id}
                          className={`text-[9px] font-medium px-1 py-0.5 rounded truncate ${
                            ev.type === "DEADLINE"
                              ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                              : ev.type === "START"
                                ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                                : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          }`}
                        >
                          {ev.type === "DEADLINE" ? "DL: " : ev.type === "START" ? "Start: " : "End: "}
                          {ev.title}
                        </div>
                      ))}
                      {evs.length > 2 && (
                        <div className="text-[9px] text-[var(--fg-subtle)] px-1">+{evs.length - 2} more</div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="px-4 py-2.5 flex items-center gap-4 text-[11px] text-[var(--fg-muted)] border-t border-[var(--border)]">
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-amber-500/60" /> Registration Deadline</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-indigo-500/60" /> Event Start</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-emerald-500/60" /> Event End</span>
            </div>
          </div>

          {/* Selected Day Drawer */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
            <h2 className="font-semibold text-sm">
              {selectedDay ? format(selectedDay, "EEEE, MMM d, yyyy") : "Select a date"}
            </h2>
            {selectedEvents.length === 0 ? (
              <p className="text-xs text-[var(--fg-subtle)]">No deadlines or events on this day.</p>
            ) : (
              <ul className="space-y-2.5">
                {selectedEvents.map((ev) => (
                  <li key={ev.id} className="p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                          ev.type === "DEADLINE"
                            ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                            : ev.type === "START"
                              ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                              : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        }`}
                      >
                        {ev.type === "DEADLINE" ? "Reg Deadline" : ev.type === "START" ? "Starts" : "Ends"}
                      </span>
                      <span className="text-[10px] text-[var(--fg-subtle)]">{ev.sourcePlatform}</span>
                    </div>
                    <Link href={`/hackathons/${ev.slug}`} className="block text-sm font-semibold hover:text-[var(--accent)]">
                      {ev.title}
                    </Link>
                    <div className="flex items-center justify-between text-[11px] text-[var(--fg-subtle)]">
                      <span>{ev.mode}</span>
                      <a href={ev.registrationUrl} target="_blank" rel="noopener noreferrer" className="text-[var(--accent)] inline-flex items-center gap-1 hover:underline">
                        Register <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

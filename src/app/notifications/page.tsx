"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Trash2, Clock, ExternalLink } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/components/toast-provider";
import { formatDate } from "@/lib/utils";

interface Notif {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  linkUrl: string | null;
  createdAt: string;
}

interface ReminderItem {
  id: string;
  triggerType: string;
  channel: string;
  scheduledFor: string;
  status: string;
  message: string | null;
  hackathon: { id: string; slug: string; title: string };
}

export default function NotificationsPage() {
  const { user, loading: authLoading, refreshUnread } = useAuth();
  const { toast } = useToast();
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true);
    try {
      const [nRes, rRes] = await Promise.all([
        fetch("/api/notifications", { cache: "no-store" }),
        fetch("/api/reminders", { cache: "no-store" }),
      ]);
      if (nRes.ok) {
        const j = (await nRes.json()) as { notifications: Notif[] };
        setNotifs(j.notifications);
      }
      if (rRes.ok) {
        const j = (await rRes.json()) as { reminders: ReminderItem[] };
        setReminders(j.reminders);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading) void load();
  }, [authLoading, load]);

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    toast("All notifications marked as read.", "success");
    void load();
    void refreshUnread();
  };

  const markRead = async (id: string) => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isRead: true }),
    });
    void load();
    void refreshUnread();
  };

  const deleteReminder = async (id: string) => {
    await fetch(`/api/reminders?id=${id}`, { method: "DELETE" });
    toast("Reminder deleted.", "success");
    void load();
  };

  if (!authLoading && !user) {
    return (
      <AppShell>
        <div className="max-w-md mx-auto my-12 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center space-y-3">
          <Bell className="w-8 h-8 text-[var(--accent)] mx-auto" />
          <h1 className="text-lg font-bold">Notifications & Reminders</h1>
          <p className="text-xs text-[var(--fg-muted)]">Sign in to manage deadline alerts and view updates.</p>
          <Link href="/login" className="inline-flex h-9 px-5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold items-center">Sign in</Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
            <p className="text-sm text-[var(--fg-muted)]">In-app alerts and scheduled deadline reminders ({user?.timezone}).</p>
          </div>
          <button
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-xs font-medium"
          >
            <CheckCheck className="w-4 h-4" /> Mark all read
          </button>
        </div>

        {/* Notifications Feed */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Inbox</h2>
          {loading ? (
            <div className="h-32 rounded-2xl bg-[var(--surface)] animate-pulse" />
          ) : notifs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border)] p-8 text-center text-xs text-[var(--fg-subtle)]">
              No notifications yet.
            </div>
          ) : (
            <div className="space-y-2">
              {notifs.map((n) => (
                <div
                  key={n.id}
                  onClick={() => !n.isRead && markRead(n.id)}
                  className={`rounded-xl border p-4 cursor-pointer transition-colors ${
                    n.isRead
                      ? "border-[var(--border)] bg-[var(--surface)] opacity-75"
                      : "border-indigo-500/35 bg-[var(--accent-soft)]/50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {!n.isRead && <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />}
                      <span className="text-sm font-semibold">{n.title}</span>
                    </div>
                    <span className="text-[11px] text-[var(--fg-subtle)] shrink-0">{formatDate(n.createdAt, user?.timezone)}</span>
                  </div>
                  <p className="text-xs text-[var(--fg-muted)] mt-1">{n.message}</p>
                  {n.linkUrl && (
                    <Link href={n.linkUrl} className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent)] mt-2 hover:underline">
                      Open <ExternalLink className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Scheduled Reminders */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-amber-500" /> Scheduled Reminders ({reminders.length})
          </h2>
          {reminders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border)] p-8 text-center text-xs text-[var(--fg-subtle)]">
              Save any hackathon to automatically schedule 7-day, 1-day, and deadline-day reminders.
            </div>
          ) : (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
              {reminders.map((r) => (
                <div key={r.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/hackathons/${r.hackathon.slug}`} className="text-sm font-semibold hover:text-[var(--accent)] truncate block">
                      {r.hackathon.title}
                    </Link>
                    <div className="text-xs text-[var(--fg-subtle)] mt-0.5">
                      {r.triggerType.replace(/_/g, " ")} · {formatDate(r.scheduledFor, user?.timezone)} · {r.channel} ·{" "}
                      <span className="font-semibold uppercase text-emerald-600 dark:text-emerald-400">{r.status}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => deleteReminder(r.id)}
                    className="p-2 rounded-lg text-[var(--fg-subtle)] hover:text-rose-500 hover:bg-[var(--surface-muted)]"
                    aria-label="Delete reminder"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}

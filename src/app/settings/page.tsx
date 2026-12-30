"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Sun, Moon, Save, Loader2, Send, Smartphone, CheckCircle2, AlertTriangle } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { useTheme } from "@/components/theme-provider";
import { useToast } from "@/components/toast-provider";

const TIMEZONES = [
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Dubai",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Los_Angeles",
  "UTC",
];

const MILESTONES = [
  { days: 7, label: "7 days before deadline" },
  { days: 3, label: "3 days before deadline" },
  { days: 1, label: "1 day before deadline" },
  { days: 0, label: "On deadline day" },
];

function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const bytes = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    bytes[i] = rawData.charCodeAt(i);
  }
  return bytes.buffer;
}

export default function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();

  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [preferredTime, setPreferredTime] = useState("09:00");
  const [milestones, setMilestones] = useState<number[]>([7, 3, 1, 0]);
  const [inApp, setInApp] = useState(true);
  const [email, setEmail] = useState(true);
  const [push, setPush] = useState(false);
  const [permissionState, setPermissionState] = useState<string>("default");
  const [saving, setSaving] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (!("Notification" in window) || !("serviceWorker" in navigator)) {
        setPermissionState("unsupported");
      } else {
        setPermissionState(Notification.permission);
      }
    }
  }, []);

  useEffect(() => {
    if (user) {
      setNotificationsEnabled(user.profile?.notificationsEnabled ?? true);
      setTimezone(user.timezone || "Asia/Kolkata");
      setPreferredTime(user.profile?.preferredNotifyTime || "09:00");
      setMilestones(user.profile?.reminderDaysBefore ?? [7, 3, 1, 0]);
      setInApp(user.profile?.reminderInApp ?? true);
      setEmail(user.profile?.reminderEmail ?? true);
      setPush(user.profile?.reminderPush ?? false);
    }
  }, [user]);

  const toggleMilestone = (days: number) => {
    setMilestones((prev) =>
      prev.includes(days) ? prev.filter((d) => d !== days) : [...prev, days].sort((a, b) => b - a)
    );
  };

  const enableBrowserPush = async () => {
    if (typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator)) {
      toast("Web Push is not supported in this browser.", "error");
      return;
    }

    setPushBusy(true);
    try {
      const perm = await Notification.requestPermission();
      setPermissionState(perm);
      if (perm !== "granted") {
        toast("Notification permission was denied. Enable it in your browser site settings.", "error");
        return;
      }

      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      const keyRes = await fetch("/api/push/subscribe");
      const keyData = (await keyRes.json()) as { publicKey?: string };
      if (!keyData.publicKey) {
        toast("VAPID public key is not configured on the server.", "error");
        return;
      }

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyData.publicKey),
      });

      const jsonSub = sub.toJSON();
      const saveRes = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: jsonSub.endpoint,
          keys: jsonSub.keys,
        }),
      });

      if (saveRes.ok) {
        setPush(true);
        await refreshUser();
        toast("Browser push notifications enabled on this device!", "success");
      } else {
        toast("Could not save push subscription.", "error");
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : "Failed to enable push", "error");
    } finally {
      setPushBusy(false);
    }
  };

  const disableBrowserPush = async () => {
    setPushBusy(true);
    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (sub) {
          await fetch("/api/push/subscribe", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: sub.endpoint }),
          });
          await sub.unsubscribe();
        }
      }
      setPush(false);
      await refreshUser();
      toast("Push notifications disabled on this device.", "info");
    } finally {
      setPushBusy(false);
    }
  };

  const sendTestPush = async () => {
    const res = await fetch("/api/push/test", { method: "POST" });
    const j = (await res.json()) as { error?: string };
    if (res.ok) {
      toast("Test push sent! Check your device notification tray.", "success");
    } else {
      toast(j.error || "Could not send test push", "error");
    }
  };

  const onSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notificationsEnabled,
          timezone,
          preferredNotifyTime: preferredTime,
          reminderDaysBefore: milestones,
          reminderInApp: inApp,
          reminderEmail: email,
          reminderPush: push,
        }),
      });
      if (res.ok) {
        await refreshUser();
        toast("Notification preferences saved!", "success");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Settings & Notifications</h1>
          <p className="text-sm text-[var(--fg-muted)]">
            Configure deadline milestones, preferred reminder time, and browser/mobile push notifications.
          </p>
        </div>

        {/* Theme */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
          <h2 className="text-sm font-semibold">Appearance</h2>
          <div className="flex gap-3">
            <button
              onClick={() => setTheme("light")}
              className={`flex-1 flex items-center justify-center gap-2 h-10 rounded-xl border text-sm font-medium ${
                theme === "light" ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]" : "border-[var(--border)]"
              }`}
            >
              <Sun className="w-4 h-4" /> Light
            </button>
            <button
              onClick={() => setTheme("dark")}
              className={`flex-1 flex items-center justify-center gap-2 h-10 rounded-xl border text-sm font-medium ${
                theme === "dark" ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]" : "border-[var(--border)]"
              }`}
            >
              <Moon className="w-4 h-4" /> Dark
            </button>
          </div>
        </section>

        {/* Notification Preferences */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Bell className="w-4 h-4 text-[var(--accent)]" /> Deadline Reminder Settings
            </h2>
            {user && (
              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={notificationsEnabled}
                  onChange={(e) => setNotificationsEnabled(e.target.checked)}
                  className="accent-indigo-600 w-4 h-4"
                />
                {notificationsEnabled ? "Enabled" : "Paused"}
              </label>
            )}
          </div>

          {user ? (
            <>
              {/* Milestones */}
              <div className="space-y-2">
                <label className="block text-xs font-medium text-[var(--fg-muted)]">Notify me at these milestones</label>
                <div className="grid sm:grid-cols-2 gap-2">
                  {MILESTONES.map((m) => (
                    <label
                      key={m.days}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 text-xs cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={milestones.includes(m.days)}
                        onChange={() => toggleMilestone(m.days)}
                        className="accent-indigo-600"
                      />
                      <span>{m.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Time & Timezone */}
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">Preferred Notification Time</label>
                  <input
                    type="time"
                    value={preferredTime}
                    onChange={(e) => setPreferredTime(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">Your Timezone</label>
                  <select value={timezone} onChange={(e) => setTimezone(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-sm">
                    {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
                  </select>
                </div>
              </div>

              {/* Channels */}
              <div className="space-y-2 text-sm">
                <label className="flex items-center justify-between p-3 rounded-xl bg-[var(--surface-muted)] cursor-pointer">
                  <span>In-app notifications</span>
                  <input type="checkbox" checked={inApp} onChange={(e) => setInApp(e.target.checked)} className="accent-indigo-600 w-4 h-4" />
                </label>
                <label className="flex items-center justify-between p-3 rounded-xl bg-[var(--surface-muted)] cursor-pointer">
                  <span>Email reminders (Resend)</span>
                  <input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} className="accent-indigo-600 w-4 h-4" />
                </label>
              </div>

              {/* Web Push & PWA Card */}
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold flex items-center gap-1.5">
                      <Smartphone className="w-4 h-4 text-[var(--accent)]" />
                      Browser & Mobile Push Notifications
                    </div>
                    <p className="text-xs text-[var(--fg-muted)] mt-0.5">
                      Receive deadline alerts on your laptop or phone even when HackTrack is closed.
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)]">
                    {permissionState === "granted" ? "Allowed" : permissionState === "denied" ? "Blocked" : permissionState === "unsupported" ? "Unsupported" : "Not Set"}
                  </span>
                </div>

                {permissionState === "denied" && (
                  <div className="flex items-start gap-2 text-xs text-amber-600 dark:text-amber-400">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>Notifications are blocked in your browser. Click the lock/tune icon in your address bar to allow notifications, then retry.</span>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {push && permissionState === "granted" ? (
                    <>
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-semibold mr-2">
                        <CheckCircle2 className="w-4 h-4" /> Active on this device
                      </span>
                      <button
                        type="button"
                        onClick={sendTestPush}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold"
                      >
                        <Send className="w-3 h-3" /> Send Test Alert
                      </button>
                      <button
                        type="button"
                        disabled={pushBusy}
                        onClick={disableBrowserPush}
                        className="h-8 px-3 rounded-lg border border-[var(--border)] text-xs font-medium"
                      >
                        Disable on Device
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={pushBusy || permissionState === "unsupported"}
                      onClick={enableBrowserPush}
                      className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[var(--fg)] text-[var(--bg)] text-xs font-semibold disabled:opacity-50"
                    >
                      {pushBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bell className="w-3.5 h-3.5" />}
                      Enable Push Notifications
                    </button>
                  )}
                </div>

                <p className="text-[11px] text-[var(--fg-subtle)] leading-relaxed">
                  <strong>Mobile PWA note:</strong> Works natively in Android Chrome/Edge. On iPhone/iPad (iOS 16.4+), tap <strong>Share → Add to Home Screen</strong> first, then open HackTrack from your Home Screen to enable push alerts.
                </p>
              </div>

              <button
                onClick={onSave}
                disabled={saving}
                className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Notification Settings
              </button>
            </>
          ) : (
            <p className="text-xs text-[var(--fg-muted)]">
              <Link href="/login" className="text-[var(--accent)] underline">Sign in</Link> to configure deadline milestones and push notifications.
            </p>
          )}
        </section>
      </div>
    </AppShell>
  );
}

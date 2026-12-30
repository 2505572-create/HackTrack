"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { User, Save, Loader2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/components/toast-provider";
import { INTEREST_OPTIONS } from "@/lib/utils";
import { INDIAN_STATES } from "@/lib/geo";

export default function ProfilePage() {
  const { user, loading, refreshUser } = useAuth();
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: "",
    college: "",
    degree: "",
    year: "",
    city: "",
    state: "",
    country: "India",
    preferredMode: "BOTH",
    interests: [] as string[],
    bio: "",
    githubUrl: "",
    linkedinUrl: "",
  });

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || "",
        college: user.profile?.college || "",
        degree: user.profile?.degree || "",
        year: user.profile?.year || "",
        city: user.profile?.city || "",
        state: user.profile?.state || "",
        country: user.profile?.country || "India",
        preferredMode: user.profile?.preferredMode || "BOTH",
        interests: user.profile?.interests || [],
        bio: user.profile?.bio || "",
        githubUrl: user.profile?.githubUrl || "",
        linkedinUrl: user.profile?.linkedinUrl || "",
      });
    }
  }, [user]);

  const toggleInterest = (item: string) => {
    setForm((prev) => ({
      ...prev,
      interests: prev.interests.includes(item)
        ? prev.interests.filter((x) => x !== item)
        : [...prev.interests, item],
    }));
  };

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, onboardingDone: true }),
      });
      if (res.ok) {
        await refreshUser();
        toast("Profile saved! Dashboard recommendations updated.", "success");
      } else {
        const err = (await res.json()) as { error?: string };
        toast(err.error || "Could not save profile", "error");
      }
    } finally {
      setSaving(false);
    }
  };

  if (!loading && !user) {
    return (
      <AppShell>
        <div className="max-w-md mx-auto my-12 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center space-y-3">
          <User className="w-8 h-8 text-[var(--accent)] mx-auto" />
          <h1 className="text-lg font-bold">Student Profile</h1>
          <p className="text-xs text-[var(--fg-muted)]">Sign in to customize your college, city, and interests.</p>
          <Link href="/login" className="inline-flex h-9 px-5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold items-center">Sign in</Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <form onSubmit={onSave} className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Student Profile</h1>
          <p className="text-sm text-[var(--fg-muted)]">
            Your city and interests power personalized recommendations and local college discovery.
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">Full name</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-sm outline-none" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">Email</label>
              <input value={user?.email || ""} disabled className="w-full h-10 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/60 text-sm opacity-70" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">College / University</label>
              <input value={form.college} onChange={(e) => setForm({ ...form, college: e.target.value })} placeholder="e.g. RV College of Engineering" className="w-full h-10 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-sm outline-none" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">Degree</label>
                <input value={form.degree} onChange={(e) => setForm({ ...form, degree: e.target.value })} placeholder="B.Tech CSE" className="w-full h-10 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-sm outline-none" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">Year</label>
                <select value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} className="w-full h-10 px-2 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-sm outline-none">
                  <option value="">Select</option>
                  <option value="1st Year">1st Year</option>
                  <option value="2nd Year">2nd Year</option>
                  <option value="3rd Year">3rd Year</option>
                  <option value="4th Year">4th Year</option>
                  <option value="Postgrad">Postgrad</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">City</label>
              <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Bengaluru" className="w-full h-10 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-sm outline-none" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">State</label>
              <select value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="w-full h-10 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-sm outline-none">
                <option value="">Select state</option>
                {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--fg-muted)] mb-2">Preferred hackathon mode</label>
            <div className="inline-flex gap-2">
              {["ONLINE", "OFFLINE", "BOTH"].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setForm({ ...form, preferredMode: m })}
                  className={`px-4 py-1.5 rounded-lg text-xs font-semibold border ${
                    form.preferredMode === m
                      ? "bg-[var(--accent)] text-white border-[var(--accent)]"
                      : "border-[var(--border)] text-[var(--fg-muted)]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--fg-muted)] mb-2">Areas of interest</label>
            <div className="flex flex-wrap gap-2">
              {INTEREST_OPTIONS.map((item) => {
                const active = form.interests.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleInterest(item)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                      active
                        ? "bg-[var(--accent-soft)] border-indigo-500/40 text-[var(--accent)]"
                        : "border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-muted)]"
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <input value={form.githubUrl} onChange={(e) => setForm({ ...form, githubUrl: e.target.value })} placeholder="GitHub URL (optional)" className="h-10 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-sm outline-none" />
            <input value={form.linkedinUrl} onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })} placeholder="LinkedIn URL (optional)" className="h-10 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-sm outline-none" />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 h-10 px-6 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Profile
          </button>
        </div>
      </form>
    </AppShell>
  );
}

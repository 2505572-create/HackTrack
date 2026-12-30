"use client";

import { useState } from "react";
import Link from "next/link";
import { Zap, ArrowLeft, Loader2, CheckCircle2 } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ message: string; devResetUrl?: string } | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { message?: string; devResetUrl?: string; error?: string };
      setResult({
        message: data.message || data.error || "Request processed.",
        devResetUrl: data.devResetUrl,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] px-4">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-7 shadow-sm">
        <Link href="/" className="flex items-center gap-2.5 mb-6">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center">
            <Zap className="w-4 h-4 text-white" strokeWidth={2.5} />
          </div>
          <span className="font-bold text-lg tracking-tight">HackTrack</span>
        </Link>

        <h1 className="text-xl font-bold">Reset your password</h1>
        <p className="text-sm text-[var(--fg-muted)] mt-1">We&apos;ll send a secure reset link to your email address.</p>

        {result ? (
          <div className="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm space-y-2">
            <div className="flex items-start gap-2 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{result.message}</span>
            </div>
            {result.devResetUrl && (
              <div className="pt-2 border-t border-emerald-500/20 text-xs">
                <p className="text-[var(--fg-muted)] mb-1">Local dev mode (Resend API key not set):</p>
                <a href={result.devResetUrl} className="text-[var(--accent)] underline break-all">
                  {result.devResetUrl}
                </a>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-5 space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@college.edu"
              className="w-full h-10 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] focus:bg-[var(--surface)] focus:border-[var(--accent)] text-sm outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold flex items-center justify-center"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Send Reset Link"}
            </button>
          </form>
        )}

        <Link href="/login" className="mt-6 inline-flex items-center gap-1.5 text-xs text-[var(--fg-muted)] hover:text-[var(--fg)]">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to sign in
        </Link>
      </div>
    </div>
  );
}

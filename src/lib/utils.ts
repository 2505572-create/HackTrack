import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function sanitizeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function stripHtml(input: string | null | undefined): string {
  if (!input) return "";
  return input
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function formatDate(date: Date | string | null | undefined, timezone?: string): string {
  if (!date) return "TBA";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "TBA";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      month: "short",
      day: "numeric",
      year: "numeric",
      ...(timezone ? { timeZone: timezone } : {}),
    }).format(d);
  } catch {
    return d.toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" });
  }
}

export function formatDateRange(
  start: Date | string | null | undefined,
  end: Date | string | null | undefined,
  timezone?: string
): string {
  if (!start && !end) return "Dates TBA";
  if (start && !end) return formatDate(start, timezone);
  if (!start && end) return `Ends ${formatDate(end, timezone)}`;
  return `${formatDate(start, timezone)} – ${formatDate(end, timezone)}`;
}

export function daysUntil(date: Date | string | null | undefined): number | null {
  if (!date) return null;
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return null;
  const diffMs = d.getTime() - Date.now();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function formatDeadlineBadge(date: Date | string | null | undefined): {
  label: string;
  tone: "urgent" | "soon" | "normal" | "closed" | "tba";
} {
  const days = daysUntil(date);
  if (days === null) return { label: "Deadline TBA", tone: "tba" };
  if (days < 0) return { label: "Closed", tone: "closed" };
  if (days === 0) return { label: "Closes today", tone: "urgent" };
  if (days === 1) return { label: "1 day left", tone: "urgent" };
  if (days <= 7) return { label: `${days} days left`, tone: "soon" };
  return { label: `${days} days left`, tone: "normal" };
}

export function formatPrizeDisplay(prizeText: string | null | undefined, prizeUsd?: number | null): string {
  const clean = stripHtml(prizeText);
  if (clean && clean !== "$0" && clean !== "0") return clean;
  if (prizeUsd && prizeUsd > 0) {
    return `$${Math.round(prizeUsd).toLocaleString("en-US")}`;
  }
  return "Swag / TBA";
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export const INTEREST_OPTIONS = [
  "AI/ML",
  "Web Development",
  "Blockchain",
  "Robotics",
  "FinTech",
  "Cybersecurity",
  "Cloud & DevOps",
  "Mobile",
  "IoT & Hardware",
  "Open Innovation",
  "Social Good",
  "HealthTech",
  "Climate & Sustainability",
  "AR/VR",
  "Gaming",
  "Data Science",
  "EdTech",
  "Developer Tools",
] as const;

export const MODE_OPTIONS = ["ONLINE", "OFFLINE", "HYBRID"] as const;
export const DIFFICULTY_OPTIONS = ["ALL", "BEGINNER", "INTERMEDIATE", "ADVANCED"] as const;

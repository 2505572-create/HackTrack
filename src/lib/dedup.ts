import crypto from "crypto";

export function normalizeTextForMatch(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\b(the|hackathon|hack|challenge|edition|annual|online|virtual|global|india|2024|2025|2026|2027|v1|v2|v3)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildFingerprint(params: {
  title: string;
  organiserName: string;
  startDate?: Date | null;
  registrationUrl?: string | null;
}): string {
  const normTitle = normalizeTextForMatch(params.title) || params.title.toLowerCase().trim();
  const normOrg = params.organiserName.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24);
  const datePart = params.startDate ? params.startDate.toISOString().slice(0, 7) : "nodate";
  let hostPart = "";
  if (params.registrationUrl) {
    try {
      const u = new URL(params.registrationUrl);
      hostPart = u.hostname.replace(/^www\./, "").toLowerCase();
    } catch {
      hostPart = "";
    }
  }
  const raw = `${normTitle}|${normOrg}|${datePart}|${hostPart}`;
  return crypto.createHash("sha256").update(raw).digest("hex").slice(0, 32);
}

export function jaccardSimilarity(a: string, b: string): number {
  const setA = new Set(normalizeTextForMatch(a).split(" ").filter((t) => t.length > 1));
  const setB = new Set(normalizeTextForMatch(b).split(" ").filter((t) => t.length > 1));
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export interface DuplicateCandidate {
  hackathonA: {
    id: string;
    title: string;
    organiserName: string;
    sourcePlatform: string;
    startDate: string | null;
    registrationUrl: string;
    verified: boolean;
  };
  hackathonB: {
    id: string;
    title: string;
    organiserName: string;
    sourcePlatform: string;
    startDate: string | null;
    registrationUrl: string;
    verified: boolean;
  };
  score: number;
  reason: string;
}

export function findPotentialDuplicates(
  hackathons: Array<{
    id: string;
    title: string;
    organiserName: string;
    sourcePlatform: string;
    startDate: Date | null;
    registrationUrl: string;
    verified: boolean;
  }>
): DuplicateCandidate[] {
  const results: DuplicateCandidate[] = [];
  const cap = Math.min(hackathons.length, 300);

  for (let i = 0; i < cap; i++) {
    for (let j = i + 1; j < cap; j++) {
      const a = hackathons[i];
      const b = hackathons[j];

      const sameUrl =
        a.registrationUrl &&
        b.registrationUrl &&
        a.registrationUrl.split("?")[0].replace(/\/$/, "").toLowerCase() ===
          b.registrationUrl.split("?")[0].replace(/\/$/, "").toLowerCase();

      const sim = jaccardSimilarity(a.title, b.title);

      if (sameUrl || sim >= 0.72) {
        let score = sameUrl ? 0.99 : sim;
        const reasons: string[] = [];
        if (sameUrl) reasons.push("Identical registration URL");
        if (sim >= 0.72) reasons.push(`Title similarity ${(sim * 100).toFixed(0)}%`);
        if (
          a.organiserName.toLowerCase().trim() === b.organiserName.toLowerCase().trim() &&
          a.organiserName.trim().length > 2
        ) {
          score = Math.min(1, score + 0.1);
          reasons.push("Same organiser");
        }
        if (a.startDate && b.startDate) {
          const diffDays = Math.abs(a.startDate.getTime() - b.startDate.getTime()) / (1000 * 60 * 60 * 24);
          if (diffDays <= 3) {
            score = Math.min(1, score + 0.08);
            reasons.push("Overlapping dates");
          }
        }

        if (score >= 0.75) {
          results.push({
            hackathonA: {
              id: a.id,
              title: a.title,
              organiserName: a.organiserName,
              sourcePlatform: a.sourcePlatform,
              startDate: a.startDate ? a.startDate.toISOString() : null,
              registrationUrl: a.registrationUrl,
              verified: a.verified,
            },
            hackathonB: {
              id: b.id,
              title: b.title,
              organiserName: b.organiserName,
              sourcePlatform: b.sourcePlatform,
              startDate: b.startDate ? b.startDate.toISOString() : null,
              registrationUrl: b.registrationUrl,
              verified: b.verified,
            },
            score: Number(score.toFixed(2)),
            reason: reasons.join(" • "),
          });
        }
      }
    }
  }

  return results.sort((x, y) => y.score - x.score).slice(0, 50);
}

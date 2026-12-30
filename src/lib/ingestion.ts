import { prisma } from "./prisma";
import { buildFingerprint } from "./dedup";
import { extractLocationParts, resolveCityCoords } from "./geo";
import { sanitizeUrl, slugify, stripHtml } from "./utils";

export interface NormalizedHackathonInput {
  sourcePlatform: string;
  externalId: string;
  title: string;
  tagline?: string | null;
  description: string;
  organiserName: string;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  location?: string | null;
  venue?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  mode: "ONLINE" | "OFFLINE" | "HYBRID";
  isFree: boolean;
  entryFee?: string | null;
  startDate?: Date | null;
  endDate?: Date | null;
  registrationDeadline?: Date | null;
  prizePoolText?: string | null;
  prizePoolUsd: number;
  currency: string;
  eligibility?: string | null;
  minTeamSize?: number | null;
  maxTeamSize?: number | null;
  themes: string[];
  requiredSkills: string[];
  difficulty: "ALL" | "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
  faqs?: Array<{ question: string; answer: string }>;
  registrationUrl: string;
  detailsUrl?: string | null;
  websiteUrl?: string | null;
  isCollegeEvent: boolean;
  verified: boolean;
  featured?: boolean;
  registrationsCount?: number;
}

const INR_TO_USD = 0.012;

function parsePrizeNumber(raw: string | null | undefined): { text: string | null; usd: number; currency: string } {
  const clean = stripHtml(raw);
  if (!clean) return { text: null, usd: 0, currency: "USD" };
  const numMatch = clean.replace(/,/g, "").match(/(\d+(?:\.\d+)?)/);
  const value = numMatch ? Number.parseFloat(numMatch[1]) : 0;
  if (clean.includes("₹") || /inr|rs\.?/i.test(clean)) {
    return { text: clean, usd: Number.isFinite(value) ? value * INR_TO_USD : 0, currency: "INR" };
  }
  if (clean.includes("€") || /eur/i.test(clean)) {
    return { text: clean, usd: Number.isFinite(value) ? value * 1.08 : 0, currency: "EUR" };
  }
  if (clean.includes("£") || /gbp/i.test(clean)) {
    return { text: clean, usd: Number.isFinite(value) ? value * 1.27 : 0, currency: "GBP" };
  }
  return { text: clean, usd: Number.isFinite(value) ? value : 0, currency: "USD" };
}

function parseDevpostDateRange(raw: string | null | undefined): { startDate: Date | null; endDate: Date | null } {
  if (!raw) return { startDate: null, endDate: null };
  const parts = raw.split(/\s*-\s*/);
  if (parts.length === 2) {
    const endRaw = parts[1].trim();
    const yearMatch = endRaw.match(/(\d{4})/);
    const year = yearMatch ? yearMatch[1] : String(new Date().getFullYear());
    const startRaw = /\d{4}/.test(parts[0]) ? parts[0].trim() : `${parts[0].trim()}, ${year}`;
    const s = new Date(startRaw);
    const e = new Date(endRaw);
    return {
      startDate: Number.isNaN(s.getTime()) ? null : s,
      endDate: Number.isNaN(e.getTime()) ? null : e,
    };
  }
  const d = new Date(raw);
  return { startDate: Number.isNaN(d.getTime()) ? null : d, endDate: null };
}

function detectCollegeEvent(title: string, org: string, description: string): boolean {
  const hay = `${title} ${org} ${description.slice(0, 300)}`.toLowerCase();
  return /\b(university|college|institute|iit|nit|iiit|bits|vit|srm|amity|manipal|rvce|bms|pes|mit|stanford|berkeley|campus|student club|gdsc|gdg|ieee|acm|csi|dept\.? of|school of engineering)\b/.test(
    hay
  );
}

function computeStatus(startDate?: Date | null, endDate?: Date | null, regDeadline?: Date | null): "UPCOMING" | "ONGOING" | "ARCHIVED" {
  const now = Date.now();
  if (endDate && endDate.getTime() < now - 12 * 60 * 60 * 1000) return "ARCHIVED";
  if (!endDate && regDeadline && regDeadline.getTime() < now - 7 * 24 * 60 * 60 * 1000) return "ARCHIVED";
  if (startDate && startDate.getTime() <= now && (!endDate || endDate.getTime() >= now)) return "ONGOING";
  return "UPCOMING";
}

function inferDifficulty(themes: string[], text: string): "ALL" | "BEGINNER" | "INTERMEDIATE" | "ADVANCED" {
  const lower = `${themes.join(" ")} ${text.slice(0, 400)}`.toLowerCase();
  if (lower.includes("beginner friendly") || lower.includes("beginner-friendly") || lower.includes("beginners")) {
    return "BEGINNER";
  }
  if (lower.includes("advanced") || lower.includes("research")) return "ADVANCED";
  return "ALL";
}

// ---------------------------------------------------------------------------
// 1. DEVPOST PUBLIC API ADAPTER
// ---------------------------------------------------------------------------
export async function fetchDevpostHackathons(pages = 2): Promise<NormalizedHackathonInput[]> {
  const results: NormalizedHackathonInput[] = [];
  for (let page = 1; page <= pages; page++) {
    const url = `https://devpost.com/api/hackathons?page=${page}&per_page=24&status[]=upcoming&status[]=open`;
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "HackTrack/1.0 (+hackathon-discovery)" },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) break;
    const json = (await res.json()) as { hackathons?: Array<Record<string, unknown>> };
    const items = json.hackathons ?? [];
    if (items.length === 0) break;

    for (const item of items) {
      const id = String(item.id ?? "");
      const title = stripHtml(String(item.title ?? ""));
      const regUrl = sanitizeUrl(String(item.url ?? ""));
      if (!id || !title || !regUrl) continue;

      const displayedLoc = (item.displayed_location as { location?: string } | undefined)?.location ?? "Online";
      const isOnline = displayedLoc.toLowerCase() === "online";
      const locParts = isOnline
        ? { city: null, state: null, country: null, lat: null, lng: null }
        : extractLocationParts(displayedLoc);

      const { startDate, endDate } = parseDevpostDateRange(String(item.submission_period_dates ?? ""));
      const prize = parsePrizeNumber(String(item.prize_amount ?? ""));
      const themes = Array.isArray(item.themes)
        ? (item.themes as Array<{ name?: string }>).map((t) => stripHtml(t.name)).filter(Boolean)
        : [];
      const orgName = stripHtml(String(item.organization_name ?? "Devpost Organiser")) || "Devpost Organiser";
      const thumb = sanitizeUrl(String(item.thumbnail_url ?? ""));
      const description = `${title} hosted by ${orgName} on Devpost. ${
        item.submission_period_dates ? `Submission period: ${item.submission_period_dates}.` : ""
      } ${themes.length > 0 ? `Themes: ${themes.join(", ")}.` : ""} ${
        item.invite_only ? "Invite-only challenge." : "Open registration via Devpost."
      }`;

      results.push({
        sourcePlatform: "Devpost",
        externalId: id,
        title,
        tagline: themes.length > 0 ? `Tracks: ${themes.slice(0, 3).join(" · ")}` : `Hosted by ${orgName}`,
        description,
        organiserName: orgName,
        logoUrl: thumb,
        bannerUrl: thumb,
        location: displayedLoc,
        city: locParts.city,
        state: locParts.state,
        country: locParts.country,
        latitude: locParts.lat,
        longitude: locParts.lng,
        mode: isOnline ? "ONLINE" : "HYBRID",
        isFree: true,
        startDate,
        endDate,
        registrationDeadline: endDate,
        prizePoolText: prize.text,
        prizePoolUsd: prize.usd,
        currency: prize.currency,
        eligibility: item.invite_only ? "Invite only" : "Open to eligible participants (check Devpost rules)",
        themes,
        requiredSkills: themes.slice(0, 4),
        difficulty: inferDifficulty(themes, description),
        registrationUrl: regUrl,
        detailsUrl: regUrl,
        websiteUrl: regUrl,
        isCollegeEvent: detectCollegeEvent(title, orgName, description),
        verified: true,
        featured: Boolean(item.featured),
        registrationsCount: typeof item.registrations_count === "number" ? item.registrations_count : 0,
      });
    }
  }
  return results;
}

// ---------------------------------------------------------------------------
// 2. UNSTOP PUBLIC API ADAPTER (Strong India & College Hackathon coverage!)
// ---------------------------------------------------------------------------
export async function fetchUnstopHackathons(pages = 2): Promise<NormalizedHackathonInput[]> {
  const results: NormalizedHackathonInput[] = [];
  for (let page = 1; page <= pages; page++) {
    const url = `https://unstop.com/api/public/opportunity/search-result?opportunity=hackathons&page=${page}&per_page=25&oppstatus=open`;
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "HackTrack/1.0 (+hackathon-discovery)" },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) break;
    const json = (await res.json()) as { data?: { data?: Array<Record<string, unknown>> } };
    const items = json.data?.data ?? [];
    if (items.length === 0) break;

    for (const item of items) {
      const id = String(item.id ?? "");
      const title = stripHtml(String(item.title ?? ""));
      const publicUrl = String(item.public_url ?? "");
      const fullUrl = sanitizeUrl(publicUrl.startsWith("http") ? publicUrl : `https://unstop.com/${publicUrl.replace(/^\//, "")}`);
      if (!id || !title || !fullUrl) continue;

      const org = (item.organisation as { name?: string; logoUrl?: string; logoUrl2?: string } | undefined) ?? {};
      const orgName = stripHtml(org.name ?? "Unstop Organiser") || "Unstop Organiser";
      const regn = (item.regnRequirements as {
        start_regn_dt?: string;
        end_regn_dt?: string;
        min_team_size?: number;
        max_team_size?: number;
        eligibility?: string;
      } | undefined) ?? {};

      const regionStr = String(item.region ?? "").toLowerCase();
      const addrObj = item.address_with_country_logo as { city?: string; state?: string; country?: { name?: string } } | undefined;
      const locationsArr = Array.isArray(item.locations) ? (item.locations as string[]) : [];
      const rawCity = addrObj?.city || locationsArr[0] || null;
      const locInfo = extractLocationParts([rawCity, addrObj?.state, addrObj?.country?.name, title].filter(Boolean).join(", "));

      let mode: "ONLINE" | "OFFLINE" | "HYBRID" = "ONLINE";
      if (regionStr.includes("offline")) mode = "OFFLINE";
      else if (regionStr.includes("hybrid")) mode = "HYBRID";

      // Sum cash prizes when numeric
      let prizeUsd = 0;
      let prizeText: string | null = null;
      let currency = "INR";
      if (Array.isArray(item.prizes) && item.prizes.length > 0) {
        const total = (item.prizes as Array<{ cash?: number | string | null; currency?: string; others?: string | null }>).reduce(
          (acc, p) => {
            const val = typeof p.cash === "number" ? p.cash : Number.parseFloat(String(p.cash ?? "0"));
            if (p.currency && /usd|\$/i.test(p.currency)) currency = "USD";
            return acc + (Number.isFinite(val) ? val : 0);
          },
          0
        );
        if (total > 0) {
          prizeText = currency === "USD" ? `$${total.toLocaleString("en-US")}` : `₹${total.toLocaleString("en-IN")}`;
          prizeUsd = currency === "USD" ? total : total * INR_TO_USD;
        } else {
          const firstOther = (item.prizes as Array<{ others?: string | null }>).find((p) => p.others)?.others;
          if (firstOther) prizeText = stripHtml(firstOther).slice(0, 80);
        }
      }

      const startDt = regn.start_regn_dt ? new Date(regn.start_regn_dt) : null;
      const endDt = item.end_date ? new Date(String(item.end_date)) : null;
      const regDeadline = regn.end_regn_dt ? new Date(regn.end_regn_dt) : endDt;

      const skills = Array.isArray(item.required_skills)
        ? Array.from(
            new Set(
              (item.required_skills as Array<{ skill_name?: string; name?: string } | string>)
                .map((s) => (typeof s === "string" ? s : s.skill_name || s.name || "").trim())
                .filter(Boolean)
            )
          ).slice(0, 8)
        : [];

      const filters = Array.isArray(item.filters)
        ? Array.from(
            new Set(
              (item.filters as Array<{ name?: string; type?: string }>)
                .filter((f) => f.type !== "eligible")
                .map((f) => stripHtml(f.name))
                .filter(Boolean)
            )
          ).slice(0, 8)
        : [];

      const thumbObj = item.thumb as { url?: string } | string | undefined;
      const logoUrl = sanitizeUrl(String(item.logoUrl2 ?? org.logoUrl2 ?? org.logoUrl ?? ""));
      const bannerUrl = sanitizeUrl(
        typeof thumbObj === "string" ? thumbObj : thumbObj?.url ?? String(item.logoUrl2 ?? "")
      );

      const cleanDesc = stripHtml(String(item.details ?? "")).slice(0, 2800) ||
        `${title} organised by ${orgName} on Unstop.`;

      const isPaid = Boolean(item.isPaid);
      const locationLabel =
        mode === "ONLINE"
          ? "Online"
          : [locInfo.city || rawCity, locInfo.state || addrObj?.state, locInfo.country || addrObj?.country?.name || "India"]
              .filter(Boolean)
              .join(", ") || "India";

      results.push({
        sourcePlatform: "Unstop",
        externalId: id,
        title,
        tagline: orgName ? `Organised by ${orgName}` : null,
        description: cleanDesc,
        organiserName: orgName,
        logoUrl,
        bannerUrl: bannerUrl || logoUrl,
        location: locationLabel,
        city: locInfo.city || (rawCity ? stripHtml(rawCity) : null),
        state: locInfo.state || (addrObj?.state ? stripHtml(addrObj.state) : null),
        country: locInfo.country || addrObj?.country?.name || "India",
        latitude: locInfo.lat,
        longitude: locInfo.lng,
        mode,
        isFree: !isPaid,
        entryFee: isPaid ? "Check Unstop page" : null,
        startDate: startDt && !Number.isNaN(startDt.getTime()) ? startDt : null,
        endDate: endDt && !Number.isNaN(endDt.getTime()) ? endDt : null,
        registrationDeadline: regDeadline && !Number.isNaN(regDeadline.getTime()) ? regDeadline : null,
        prizePoolText: prizeText,
        prizePoolUsd: prizeUsd,
        currency,
        eligibility: regn.eligibility ? stripHtml(regn.eligibility) : "Students & developers (check Unstop)",
        minTeamSize: typeof regn.min_team_size === "number" ? regn.min_team_size : null,
        maxTeamSize: typeof regn.max_team_size === "number" ? regn.max_team_size : null,
        themes: filters.length > 0 ? filters : ["Hackathon"],
        requiredSkills: skills,
        difficulty: inferDifficulty(filters, cleanDesc),
        registrationUrl: fullUrl,
        detailsUrl: fullUrl,
        websiteUrl: fullUrl,
        isCollegeEvent: detectCollegeEvent(title, orgName, cleanDesc),
        verified: true,
        registrationsCount: typeof item.registerCount === "number" ? item.registerCount : 0,
      });
    }
  }
  return results;
}

// ---------------------------------------------------------------------------
// 3. DEVFOLIO PUBLIC SEARCH API ADAPTER (Rich India & Global Hackathons!)
// ---------------------------------------------------------------------------
export async function fetchDevfolioHackathons(): Promise<NormalizedHackathonInput[]> {
  const results: NormalizedHackathonInput[] = [];
  const buckets: Array<"application_open" | "upcoming"> = ["application_open", "upcoming"];
  const seenUuids = new Set<string>();

  for (const type of buckets) {
    const res = await fetch("https://api.devfolio.co/api/search/hackathons", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ type, from: 0, size: 30 }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) continue;
    const json = (await res.json()) as { hits?: { hits?: Array<{ _source?: Record<string, unknown> }> } };
    const hits = json.hits?.hits ?? [];

    for (const hit of hits) {
      const s = hit._source;
      if (!s) continue;
      const uuid = String(s.uuid ?? s.slug ?? "");
      if (!uuid || seenUuids.has(uuid)) continue;
      seenUuids.add(uuid);

      const title = stripHtml(String(s.name ?? ""));
      const slug = String(s.slug ?? "");
      if (!title || !slug) continue;

      const setting = (s.hackathon_setting as Record<string, unknown> | undefined) ?? {};
      const detailsUrl = `https://${slug}.devfolio.co/`;
      const regUrl = sanitizeUrl(String(setting.external_apply_url || setting.site || "")) || detailsUrl;

      const isOnline = Boolean(s.is_online);
      const rawCity = s.city ? String(s.city) : null;
      const rawState = s.state ? String(s.state) : null;
      const rawCountry = s.country ? String(s.country) : null;
      const rawLoc = s.location ? String(s.location) : null;

      const locSearch = [rawCity, rawState, rawCountry, rawLoc].filter(Boolean).join(", ");
      const geo = isOnline ? { city: null, state: null, country: null, lat: null, lng: null } : extractLocationParts(locSearch);
      const explicitCityCoord = !geo.lat && rawCity ? resolveCityCoords(rawCity) : null;

      const themes = Array.isArray(s.themes)
        ? (s.themes as Array<{ theme?: { name?: string }; name?: string } | string>)
            .map((t) => {
              if (typeof t === "string") return t;
              return t.theme?.name || t.name || "";
            })
            .filter(Boolean)
        : [];

      const hashtags = Array.isArray(s.hashtags) ? (s.hashtags as string[]).slice(0, 6) : [];
      const faqs = Array.isArray(s.hackathon_faqs)
        ? (s.hackathon_faqs as Array<{ question?: string; answer?: string }>)
            .filter((f) => f.question && f.answer)
            .slice(0, 8)
            .map((f) => ({ question: stripHtml(f.question), answer: stripHtml(f.answer) }))
        : [];

      const orgName = stripHtml(String(s.hosted_by || title)) || title;
      const startDt = s.starts_at ? new Date(String(s.starts_at)) : null;
      const endDt = s.ends_at ? new Date(String(s.ends_at)) : null;
      const regEnd = setting.reg_ends_at ? new Date(String(setting.reg_ends_at)) : startDt;

      const description =
        stripHtml(String(s.desc ?? s.tagline ?? "")).slice(0, 3000) ||
        `${title} — ${s.tagline ? stripHtml(String(s.tagline)) : "Hackathon hosted on Devfolio."}`;

      const locLabel = isOnline
        ? "Online"
        : rawLoc || [rawCity || geo.city, rawState || geo.state, rawCountry || geo.country].filter(Boolean).join(", ") || "Location TBA";

      results.push({
        sourcePlatform: "Devfolio",
        externalId: uuid,
        title,
        tagline: s.tagline ? stripHtml(String(s.tagline)) : null,
        description,
        organiserName: orgName,
        logoUrl: sanitizeUrl(String(setting.logo ?? "")),
        bannerUrl: sanitizeUrl(String(s.cover_img ?? setting.logo ?? "")),
        location: locLabel,
        venue: rawLoc,
        city: rawCity || geo.city,
        state: rawState || geo.state,
        country: rawCountry || geo.country,
        latitude: geo.lat ?? explicitCityCoord?.lat ?? null,
        longitude: geo.lng ?? explicitCityCoord?.lng ?? null,
        mode: isOnline ? "ONLINE" : "OFFLINE",
        isFree: true,
        startDate: startDt && !Number.isNaN(startDt.getTime()) ? startDt : null,
        endDate: endDt && !Number.isNaN(endDt.getTime()) ? endDt : null,
        registrationDeadline: regEnd && !Number.isNaN(regEnd.getTime()) ? regEnd : null,
        prizePoolText: null,
        prizePoolUsd: 0,
        currency: "INR",
        eligibility: setting.women_only ? "Women-focused hackathon" : "Open to builders & students (check Devfolio)",
        minTeamSize: typeof s.team_min === "number" ? s.team_min : null,
        maxTeamSize: typeof s.team_size === "number" ? s.team_size : null,
        themes: themes.length > 0 ? themes : ["Open Innovation"],
        requiredSkills: hashtags,
        difficulty: inferDifficulty(themes, description),
        faqs,
        registrationUrl: regUrl,
        detailsUrl,
        websiteUrl: sanitizeUrl(String(setting.site ?? "")) || detailsUrl,
        isCollegeEvent: detectCollegeEvent(title, orgName, description),
        verified: Boolean(s.verified || s.devfolio_official),
        featured: Boolean(s.featured),
        registrationsCount: typeof s.participants_count === "number" ? s.participants_count : 0,
      });
    }
  }
  return results;
}

// ---------------------------------------------------------------------------
// 4. RSS FEED ADAPTER (Permitted public RSS/Atom feeds)
// ---------------------------------------------------------------------------
export async function fetchRssHackathons(sourceName: string, feedUrl: string): Promise<NormalizedHackathonInput[]> {
  const safeFeed = sanitizeUrl(feedUrl);
  if (!safeFeed) return [];
  const res = await fetch(safeFeed, {
    headers: { Accept: "application/rss+xml, application/xml, text/xml" },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) return [];
  const xml = await res.text();
  const items = xml.match(/<item[\s\S]*?<\/item>/gi) ?? [];
  const results: NormalizedHackathonInput[] = [];

  for (const itemXml of items.slice(0, 30)) {
    const pick = (tag: string) => {
      const m = itemXml.match(new RegExp(`<${tag}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`, "i"));
      return m ? stripHtml(m[1]) : "";
    };
    const title = pick("title");
    const link = sanitizeUrl(pick("link"));
    const desc = pick("description");
    const guid = pick("guid") || link || title;
    const pubDate = pick("pubDate");
    if (!title || !link) continue;
    const d = pubDate ? new Date(pubDate) : null;

    results.push({
      sourcePlatform: sourceName,
      externalId: guid.slice(0, 120),
      title,
      tagline: `Via ${sourceName} RSS feed`,
      description: desc || title,
      organiserName: sourceName,
      location: "See official page",
      mode: "ONLINE",
      isFree: true,
      startDate: d && !Number.isNaN(d.getTime()) ? d : null,
      prizePoolUsd: 0,
      currency: "USD",
      themes: ["Community"],
      requiredSkills: [],
      difficulty: "ALL",
      registrationUrl: link,
      detailsUrl: link,
      websiteUrl: link,
      isCollegeEvent: detectCollegeEvent(title, sourceName, desc),
      verified: false,
    });
  }
  return results;
}

// ---------------------------------------------------------------------------
// UPSERT & DEDUP PIPELINE
// ---------------------------------------------------------------------------
export async function ensureDefaultSourcesAndCategories(): Promise<void> {
  const defaultCategories = [
    { name: "AI/ML", slug: "ai-ml", color: "#6366f1", icon: "Sparkles" },
    { name: "Web Development", slug: "web-development", color: "#0ea5e9", icon: "Globe" },
    { name: "Blockchain", slug: "blockchain", color: "#8b5cf6", icon: "Blocks" },
    { name: "FinTech", slug: "fintech", color: "#10b981", icon: "Landmark" },
    { name: "Cybersecurity", slug: "cybersecurity", color: "#ef4444", icon: "Shield" },
    { name: "Robotics", slug: "robotics", color: "#f59e0b", icon: "Cpu" },
    { name: "Social Good", slug: "social-good", color: "#14b8a6", icon: "Heart" },
    { name: "Open Innovation", slug: "open-innovation", color: "#64748b", icon: "Lightbulb" },
  ];

  for (const cat of defaultCategories) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: cat,
    });
  }

  const sources = [
    {
      name: "Devpost",
      slug: "devpost",
      type: "API",
      baseUrl: "https://devpost.com/api/hackathons",
      enabled: true,
      status: "ACTIVE",
      syncIntervalHours: 6,
      termsNote: "Public read-only discovery endpoint; links redirect directly to official Devpost pages.",
    },
    {
      name: "Unstop",
      slug: "unstop",
      type: "API",
      baseUrl: "https://unstop.com/api/public/opportunity/search-result",
      enabled: true,
      status: "ACTIVE",
      syncIntervalHours: 6,
      termsNote: "Public search API for hackathons & college competitions across India; redirects to Unstop.",
    },
    {
      name: "Devfolio",
      slug: "devfolio",
      type: "API",
      baseUrl: "https://api.devfolio.co/api/search/hackathons",
      enabled: true,
      status: "ACTIVE",
      syncIntervalHours: 6,
      termsNote: "Public hackathon search endpoint covering India & global events; redirects to Devfolio.",
    },
    {
      name: "MLH",
      slug: "mlh",
      type: "APPROVED_FEED",
      baseUrl: "https://mlh.io/seasons",
      enabled: false,
      status: "REQUIRES_KEY",
      syncIntervalHours: 12,
      termsNote: "Enable once an approved MLH RSS/partner feed URL is configured.",
    },
    {
      name: "DoraHacks",
      slug: "dorahacks",
      type: "APPROVED_FEED",
      baseUrl: "https://dorahacks.io/hackathon",
      enabled: false,
      status: "REQUIRES_KEY",
      syncIntervalHours: 12,
      termsNote: "Requires approved partner API/feed integration to comply with platform terms.",
    },
    {
      name: "HackerEarth",
      slug: "hackerearth",
      type: "APPROVED_FEED",
      baseUrl: "https://www.hackerearth.com/challenges/hackathon/",
      enabled: false,
      status: "REQUIRES_KEY",
      syncIntervalHours: 12,
      termsNote: "Configure official feed/partnership credentials to activate automated syncing.",
    },
    {
      name: "Hack2Skill",
      slug: "hack2skill",
      type: "APPROVED_FEED",
      baseUrl: "https://hack2skill.com/",
      enabled: false,
      status: "REQUIRES_KEY",
      syncIntervalHours: 12,
      termsNote: "Configure approved organiser feed or partner integration.",
    },
    {
      name: "Organiser Portal",
      slug: "organiser-portal",
      type: "ORGANISER_PORTAL",
      baseUrl: null,
      enabled: true,
      status: "ACTIVE",
      syncIntervalHours: 0,
      termsNote: "Direct submissions from colleges, technical clubs, and event organisers reviewed by admins.",
    },
  ];

  for (const s of sources) {
    await prisma.eventSource.upsert({
      where: { slug: s.slug },
      update: {},
      create: s,
    });
  }
}

export async function runIngestionForSource(sourceSlug: string): Promise<{
  source: string;
  fetched: number;
  created: number;
  updated: number;
  duplicates: number;
  status: string;
  error?: string;
}> {
  await ensureDefaultSourcesAndCategories();
  const source = await prisma.eventSource.findUnique({ where: { slug: sourceSlug } });
  if (!source) {
    return { source: sourceSlug, fetched: 0, created: 0, updated: 0, duplicates: 0, status: "FAILED", error: "Source not found" };
  }

  const syncLog = await prisma.syncLog.create({
    data: { sourceId: source.id, status: "RUNNING" },
  });

  try {
    let items: NormalizedHackathonInput[] = [];
    if (sourceSlug === "devpost") {
      items = await fetchDevpostHackathons(2);
    } else if (sourceSlug === "unstop") {
      items = await fetchUnstopHackathons(2);
    } else if (sourceSlug === "devfolio") {
      items = await fetchDevfolioHackathons();
    } else if (source.type === "RSS" && source.baseUrl) {
      items = await fetchRssHackathons(source.name, source.baseUrl);
    } else {
      await prisma.syncLog.update({
        where: { id: syncLog.id },
        data: { finishedAt: new Date(), status: "SUCCESS", errorMessage: "No automated feed configured for this source." },
      });
      return {
        source: source.name,
        fetched: 0,
        created: 0,
        updated: 0,
        duplicates: 0,
        status: "SKIPPED",
        error: "Source does not have an active automated API/RSS feed.",
      };
    }

    let created = 0;
    let updated = 0;
    let duplicates = 0;

    for (const item of items) {
      const fingerprint = buildFingerprint({
        title: item.title,
        organiserName: item.organiserName,
        startDate: item.startDate,
        registrationUrl: item.registrationUrl,
      });

      const status = computeStatus(item.startDate, item.endDate, item.registrationDeadline);

      const existingByExt = await prisma.hackathon.findUnique({
        where: {
          sourcePlatform_externalId: {
            sourcePlatform: item.sourcePlatform,
            externalId: item.externalId,
          },
        },
      });

      if (existingByExt) {
        await prisma.hackathon.update({
          where: { id: existingByExt.id },
          data: {
            title: item.title,
            tagline: item.tagline ?? existingByExt.tagline,
            description: item.description.length > 40 ? item.description : existingByExt.description,
            logoUrl: item.logoUrl ?? existingByExt.logoUrl,
            bannerUrl: item.bannerUrl ?? existingByExt.bannerUrl,
            location: item.location ?? existingByExt.location,
            venue: item.venue ?? existingByExt.venue,
            city: item.city ?? existingByExt.city,
            state: item.state ?? existingByExt.state,
            country: item.country ?? existingByExt.country,
            latitude: item.latitude ?? existingByExt.latitude,
            longitude: item.longitude ?? existingByExt.longitude,
            mode: item.mode,
            isFree: item.isFree,
            startDate: item.startDate ?? existingByExt.startDate,
            endDate: item.endDate ?? existingByExt.endDate,
            registrationDeadline: item.registrationDeadline ?? existingByExt.registrationDeadline,
            prizePoolText: item.prizePoolText ?? existingByExt.prizePoolText,
            prizePoolUsd: Math.max(item.prizePoolUsd, existingByExt.prizePoolUsd),
            themes: JSON.stringify(item.themes),
            requiredSkills: JSON.stringify(item.requiredSkills),
            faqs: item.faqs ? JSON.stringify(item.faqs) : existingByExt.faqs,
            registrationUrl: item.registrationUrl,
            detailsUrl: item.detailsUrl ?? existingByExt.detailsUrl,
            websiteUrl: item.websiteUrl ?? existingByExt.websiteUrl,
            status,
            lastVerifiedAt: new Date(),
            registrationsCount: item.registrationsCount ?? existingByExt.registrationsCount,
          },
        });
        updated += 1;
        continue;
      }

      const existingByFp = await prisma.hackathon.findUnique({ where: { fingerprint } });
      if (existingByFp) {
        duplicates += 1;
        continue;
      }

      const baseSlug = slugify(item.title) || "hackathon";
      const uniqueSlug = `${baseSlug}-${item.sourcePlatform.toLowerCase().slice(0, 3)}-${item.externalId.slice(-6).replace(/[^a-z0-9]/gi, "")}`.toLowerCase();
      const slugTaken = await prisma.hackathon.findUnique({ where: { slug: uniqueSlug } });
      const finalSlug = slugTaken ? `${uniqueSlug}-${Math.random().toString(36).slice(2, 6)}` : uniqueSlug;

      await prisma.hackathon.create({
        data: {
          slug: finalSlug,
          title: item.title,
          tagline: item.tagline ?? null,
          description: item.description,
          logoUrl: item.logoUrl ?? null,
          bannerUrl: item.bannerUrl ?? null,
          organiserName: item.organiserName,
          sourceId: source.id,
          sourcePlatform: item.sourcePlatform,
          externalId: item.externalId,
          fingerprint,
          location: item.location ?? null,
          venue: item.venue ?? null,
          latitude: item.latitude ?? null,
          longitude: item.longitude ?? null,
          city: item.city ?? null,
          state: item.state ?? null,
          country: item.country ?? null,
          mode: item.mode,
          isFree: item.isFree,
          entryFee: item.entryFee ?? null,
          startDate: item.startDate ?? null,
          endDate: item.endDate ?? null,
          registrationDeadline: item.registrationDeadline ?? null,
          prizePoolText: item.prizePoolText ?? null,
          prizePoolUsd: item.prizePoolUsd,
          currency: item.currency,
          eligibility: item.eligibility ?? null,
          minTeamSize: item.minTeamSize ?? null,
          maxTeamSize: item.maxTeamSize ?? null,
          themes: JSON.stringify(item.themes),
          requiredSkills: JSON.stringify(item.requiredSkills),
          difficulty: item.difficulty,
          faqs: JSON.stringify(item.faqs ?? []),
          registrationUrl: item.registrationUrl,
          detailsUrl: item.detailsUrl ?? null,
          websiteUrl: item.websiteUrl ?? null,
          isCollegeEvent: item.isCollegeEvent,
          verified: item.verified,
          verificationStatus: item.verified ? "VERIFIED" : "UNVERIFIED",
          status,
          featured: Boolean(item.featured),
          registrationsCount: item.registrationsCount ?? 0,
          isPublic: true,
          lastVerifiedAt: new Date(),
        },
      });
      created += 1;
    }

    await prisma.eventSource.update({
      where: { id: source.id },
      data: {
        lastSyncedAt: new Date(),
        lastSyncCount: created + updated,
        lastSyncError: null,
        status: "ACTIVE",
      },
    });

    await prisma.syncLog.update({
      where: { id: syncLog.id },
      data: {
        finishedAt: new Date(),
        status: "SUCCESS",
        fetchedCount: items.length,
        createdCount: created,
        updatedCount: updated,
        duplicateCount: duplicates,
      },
    });

    return { source: source.name, fetched: items.length, created, updated, duplicates, status: "SUCCESS" };
  } catch (e) {
    const errMsg = e instanceof Error ? e.message : "Unknown ingestion error";
    await prisma.eventSource.update({
      where: { id: source.id },
      data: { lastSyncError: errMsg, status: "ERROR" },
    });
    await prisma.syncLog.update({
      where: { id: syncLog.id },
      data: { finishedAt: new Date(), status: "FAILED", errorMessage: errMsg },
    });
    return { source: source.name, fetched: 0, created: 0, updated: 0, duplicates: 0, status: "FAILED", error: errMsg };
  }
}

export async function runAllEnabledSources() {
  await ensureDefaultSourcesAndCategories();
  const sources = await prisma.eventSource.findMany({
    where: { enabled: true, type: { in: ["API", "RSS"] } },
  });
  const summaries = [];
  for (const s of sources) {
    summaries.push(await runIngestionForSource(s.slug));
  }
  const archivedCount = await archiveExpiredHackathons();
  return { summaries, archivedCount };
}

export async function archiveExpiredHackathons(): Promise<number> {
  const cutoff = new Date(Date.now() - 12 * 60 * 60 * 1000);
  const res = await prisma.hackathon.updateMany({
    where: {
      status: { in: ["UPCOMING", "ONGOING"] },
      endDate: { lt: cutoff },
    },
    data: { status: "ARCHIVED" },
  });
  // Promote upcoming hackathons that have started
  await prisma.hackathon.updateMany({
    where: {
      status: "UPCOMING",
      startDate: { lte: new Date() },
      OR: [{ endDate: null }, { endDate: { gte: new Date() } }],
    },
    data: { status: "ONGOING" },
  });
  return res.count;
}

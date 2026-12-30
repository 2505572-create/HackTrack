import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { resolveCityCoords } from "./geo";
import { haversineKm, safeJsonParse } from "./utils";

export interface HackathonDTO {
  id: string;
  slug: string;
  title: string;
  tagline: string | null;
  description: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  organiserName: string;
  sourcePlatform: string;
  location: string | null;
  venue: string | null;
  latitude: number | null;
  longitude: number | null;
  city: string | null;
  state: string | null;
  country: string | null;
  mode: string;
  isFree: boolean;
  entryFee: string | null;
  startDate: string | null;
  endDate: string | null;
  registrationDeadline: string | null;
  proposalDeadline: string | null;
  eventTiming: string | null;
  prizePoolText: string | null;
  prizePoolUsd: number;
  currency: string;
  eligibility: string | null;
  minTeamSize: number | null;
  maxTeamSize: number | null;
  themes: string[];
  requiredSkills: string[];
  difficulty: string;
  problemStatements: string[];
  schedule: Array<{ time: string; title: string; description?: string }>;
  faqs: Array<{ question: string; answer: string }>;
  registrationUrl: string;
  detailsUrl: string | null;
  websiteUrl: string | null;
  isCollegeEvent: boolean;
  verified: boolean;
  verificationStatus: string;
  status: string;
  featured: boolean;
  viewsCount: number;
  savesCount: number;
  registrationsCount: number;
  lastVerifiedAt: string;
  createdAt: string;
  createdByUserId?: string | null;
  isSaved?: boolean;
  trackingStatus?: string | null;
  distanceKm?: number | null;
}

export function mapHackathonToDTO(
  h: Prisma.HackathonGetPayload<object>,
  extras?: { isSaved?: boolean; trackingStatus?: string | null; distanceKm?: number | null }
): HackathonDTO {
  return {
    id: h.id,
    slug: h.slug,
    title: h.title,
    tagline: h.tagline,
    description: h.description,
    logoUrl: h.logoUrl,
    bannerUrl: h.bannerUrl,
    organiserName: h.organiserName,
    sourcePlatform: h.sourcePlatform,
    location: h.location,
    venue: h.venue,
    latitude: h.latitude,
    longitude: h.longitude,
    city: h.city,
    state: h.state,
    country: h.country,
    mode: h.mode,
    isFree: h.isFree,
    entryFee: h.entryFee,
    startDate: h.startDate ? h.startDate.toISOString() : null,
    endDate: h.endDate ? h.endDate.toISOString() : null,
    registrationDeadline: h.registrationDeadline ? h.registrationDeadline.toISOString() : null,
    proposalDeadline: h.proposalDeadline ? h.proposalDeadline.toISOString() : null,
    eventTiming: h.eventTiming ?? null,
    prizePoolText: h.prizePoolText,
    prizePoolUsd: h.prizePoolUsd,
    currency: h.currency,
    eligibility: h.eligibility,
    minTeamSize: h.minTeamSize,
    maxTeamSize: h.maxTeamSize,
    themes: safeJsonParse<string[]>(h.themes, []),
    requiredSkills: safeJsonParse<string[]>(h.requiredSkills, []),
    difficulty: h.difficulty,
    problemStatements: safeJsonParse<string[]>(h.problemStatements, []),
    schedule: safeJsonParse<Array<{ time: string; title: string; description?: string }>>(h.schedule, []),
    faqs: safeJsonParse<Array<{ question: string; answer: string }>>(h.faqs, []),
    registrationUrl: h.registrationUrl,
    detailsUrl: h.detailsUrl,
    websiteUrl: h.websiteUrl,
    isCollegeEvent: h.isCollegeEvent,
    verified: h.verified,
    verificationStatus: h.verificationStatus,
    status: h.status,
    featured: h.featured,
    viewsCount: h.viewsCount,
    savesCount: h.savesCount,
    registrationsCount: h.registrationsCount,
    lastVerifiedAt: h.lastVerifiedAt.toISOString(),
    createdAt: h.createdAt.toISOString(),
    createdByUserId: h.createdByUserId,
    isSaved: extras?.isSaved ?? false,
    trackingStatus: extras?.trackingStatus ?? null,
    distanceKm: extras?.distanceKm ?? null,
  };
}

export interface SearchHackathonsParams {
  q?: string;
  city?: string;
  state?: string;
  country?: string;
  mode?: string;
  free?: string;
  minPrize?: number;
  deadlineWithinDays?: number;
  domain?: string;
  difficulty?: string;
  source?: string;
  verifiedOnly?: boolean;
  collegeOnly?: boolean;
  includeArchived?: boolean;
  sort?: string;
  page?: number;
  pageSize?: number;
  userId?: string | null;
  userInterests?: string[];
}

export async function searchHackathons(params: SearchHackathonsParams) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(60, Math.max(1, params.pageSize ?? 18));

  const andClauses: Prisma.HackathonWhereInput[] = [
    params.userId
      ? { OR: [{ isPublic: true }, { createdByUserId: params.userId }] }
      : { isPublic: true },
  ];

  if (!params.includeArchived) {
    andClauses.push({ status: { in: ["UPCOMING", "ONGOING"] } });
  }

  if (params.q && params.q.trim()) {
    const q = params.q.trim();
    andClauses.push({
      OR: [
        { title: { contains: q } },
        { organiserName: { contains: q } },
        { description: { contains: q } },
        { themes: { contains: q } },
        { city: { contains: q } },
        { state: { contains: q } },
        { location: { contains: q } },
      ],
    });
  }

  if (params.city && params.city.trim()) {
    const city = params.city.trim();
    andClauses.push({
      OR: [
        { city: { contains: city } },
        { location: { contains: city } },
        { venue: { contains: city } },
      ],
    });
  }

  if (params.state && params.state.trim()) {
    andClauses.push({ state: { contains: params.state.trim() } });
  }

  if (params.country && params.country.trim()) {
    andClauses.push({ country: { contains: params.country.trim() } });
  }

  if (params.mode && ["ONLINE", "OFFLINE", "HYBRID"].includes(params.mode.toUpperCase())) {
    andClauses.push({ mode: params.mode.toUpperCase() });
  }

  if (params.free === "true") {
    andClauses.push({ isFree: true });
  } else if (params.free === "false") {
    andClauses.push({ isFree: false });
  }

  if (params.minPrize && params.minPrize > 0) {
    andClauses.push({ prizePoolUsd: { gte: params.minPrize } });
  }

  if (params.deadlineWithinDays && params.deadlineWithinDays > 0) {
    const now = new Date();
    const upper = new Date(now.getTime() + params.deadlineWithinDays * 86400_000);
    andClauses.push({ registrationDeadline: { gte: now, lte: upper } });
  }

  if (params.domain && params.domain.trim()) {
    const dom = params.domain.trim();
    andClauses.push({
      OR: [
        { themes: { contains: dom } },
        { requiredSkills: { contains: dom } },
        { title: { contains: dom } },
        { description: { contains: dom } },
      ],
    });
  }

  if (params.difficulty && ["BEGINNER", "INTERMEDIATE", "ADVANCED"].includes(params.difficulty.toUpperCase())) {
    andClauses.push({ difficulty: params.difficulty.toUpperCase() });
  }

  if (params.source && params.source.trim()) {
    andClauses.push({ sourcePlatform: params.source.trim() });
  }

  if (params.verifiedOnly) {
    andClauses.push({ verified: true });
  }

  if (params.collegeOnly) {
    andClauses.push({ isCollegeEvent: true });
  }

  const where: Prisma.HackathonWhereInput = { AND: andClauses };

  let orderBy: Prisma.HackathonOrderByWithRelationInput[] = [{ createdAt: "desc" }];
  switch (params.sort) {
    case "deadline":
      orderBy = [{ registrationDeadline: "asc" }, { startDate: "asc" }];
      break;
    case "prize":
      orderBy = [{ prizePoolUsd: "desc" }, { registrationsCount: "desc" }];
      break;
    case "popular":
      orderBy = [{ registrationsCount: "desc" }, { featured: "desc" }];
      break;
    case "newest":
    default:
      orderBy = [{ createdAt: "desc" }];
      break;
  }

  const [total, rows] = await Promise.all([
    prisma.hackathon.count({ where }),
    prisma.hackathon.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  let savedSet = new Set<string>();
  const regMap = new Map<string, string>();
  if (params.userId && rows.length > 0) {
    const ids = rows.map((r) => r.id);
    const [saved, regs] = await Promise.all([
      prisma.savedHackathon.findMany({
        where: { userId: params.userId, hackathonId: { in: ids } },
        select: { hackathonId: true },
      }),
      prisma.registration.findMany({
        where: { userId: params.userId, hackathonId: { in: ids } },
        select: { hackathonId: true, trackingStatus: true },
      }),
    ]);
    savedSet = new Set(saved.map((s) => s.hackathonId));
    for (const r of regs) regMap.set(r.hackathonId, r.trackingStatus);
  }

  const refCity = params.city ? resolveCityCoords(params.city) : null;
  const items = rows.map((r) => {
    let dist: number | null = null;
    if (refCity && r.latitude !== null && r.longitude !== null) {
      dist = haversineKm(refCity.lat, refCity.lng, r.latitude, r.longitude);
    }
    return mapHackathonToDTO(r, {
      isSaved: savedSet.has(r.id),
      trackingStatus: regMap.get(r.id) ?? null,
      distanceKm: dist,
    });
  });

  if (params.sort === "nearest" && refCity) {
    items.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
  } else if (params.sort === "relevant" && params.userInterests && params.userInterests.length > 0) {
    const lowerInterests = params.userInterests.map((i) => i.toLowerCase());
    const score = (h: HackathonDTO) => {
      const hay = `${h.title} ${h.themes.join(" ")} ${h.requiredSkills.join(" ")} ${h.description.slice(0, 300)}`.toLowerCase();
      return lowerInterests.reduce((acc, term) => acc + (hay.includes(term) ? 1 : 0), 0);
    };
    items.sort((a, b) => score(b) - score(a));
  }

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

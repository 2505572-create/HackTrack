import { NextResponse } from "next/server";
import { getCurrentUser, requireUser, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { searchHackathons, mapHackathonToDTO } from "@/lib/hackathons";
import { manualHackathonSchema } from "@/lib/validation";
import { buildFingerprint } from "@/lib/dedup";
import { extractLocationParts } from "@/lib/geo";
import { slugify } from "@/lib/utils";
import { scheduleDefaultRemindersForHackathon } from "@/lib/reminders";

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    const { searchParams } = new URL(req.url);

    const data = await searchHackathons({
      q: searchParams.get("q") || undefined,
      city: searchParams.get("city") || undefined,
      state: searchParams.get("state") || undefined,
      country: searchParams.get("country") || undefined,
      mode: searchParams.get("mode") || undefined,
      free: searchParams.get("free") || undefined,
      minPrize: searchParams.get("minPrize") ? Number(searchParams.get("minPrize")) : undefined,
      deadlineWithinDays: searchParams.get("deadlineDays") ? Number(searchParams.get("deadlineDays")) : undefined,
      domain: searchParams.get("domain") || undefined,
      difficulty: searchParams.get("difficulty") || undefined,
      source: searchParams.get("source") || undefined,
      verifiedOnly: searchParams.get("verified") === "true",
      collegeOnly: searchParams.get("college") === "true",
      includeArchived: searchParams.get("archived") === "true",
      sort: searchParams.get("sort") || "newest",
      page: searchParams.get("page") ? Number(searchParams.get("page")) : 1,
      pageSize: searchParams.get("pageSize") ? Number(searchParams.get("pageSize")) : 18,
      userId: user?.id ?? null,
      userInterests: user?.profile?.interests ?? [],
    });

    return NextResponse.json(data);
  } catch (e) {
    console.error("GET /api/hackathons error:", e);
    return NextResponse.json({ error: "Failed to load hackathons" }, { status: 500 });
  }
}

// Allows students to manually add a hackathon they discovered outside the platform (e.g. Instagram/WhatsApp/poster)
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = manualHackathonSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }
    const d = parsed.data;
    const startDate = d.startDate ? new Date(d.startDate) : null;
    const endDate = d.endDate ? new Date(d.endDate) : null;
    const registrationDeadline = d.registrationDeadline ? new Date(d.registrationDeadline) : null;
    const proposalDeadline = d.proposalDeadline ? new Date(d.proposalDeadline) : null;

    const geo = extractLocationParts([d.city, d.state, d.country, d.location].filter(Boolean).join(", "));
    const fingerprint = buildFingerprint({
      title: d.title,
      organiserName: d.organiserName,
      startDate,
      registrationUrl: d.registrationUrl,
    });

    const existing = await prisma.hackathon.findUnique({ where: { fingerprint } });
    if (existing) {
      return NextResponse.json(
        { error: "This hackathon is already on HackTrack.", existingSlug: existing.slug },
        { status: 409 }
      );
    }

    const baseSlug = slugify(d.title) || "manual-hackathon";
    const uniqueSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 7)}`;

    const created = await prisma.hackathon.create({
      data: {
        slug: uniqueSlug,
        title: d.title,
        tagline: `Added manually by ${user.name}`,
        description: d.description,
        organiserName: d.organiserName,
        sourcePlatform: "Manual (Community)",
        externalId: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        fingerprint,
        location: d.mode === "ONLINE" ? "Online" : d.location || [d.city, d.state, d.country].filter(Boolean).join(", ") || "TBA",
        venue: d.venue || null,
        city: d.city || geo.city,
        state: d.state || geo.state,
        country: d.country || geo.country || "India",
        latitude: geo.lat,
        longitude: geo.lng,
        mode: d.mode,
        isFree: d.isFree,
        entryFee: d.entryFee || null,
        startDate: startDate && !Number.isNaN(startDate.getTime()) ? startDate : null,
        endDate: endDate && !Number.isNaN(endDate.getTime()) ? endDate : null,
        registrationDeadline: registrationDeadline && !Number.isNaN(registrationDeadline.getTime()) ? registrationDeadline : null,
        proposalDeadline: proposalDeadline && !Number.isNaN(proposalDeadline.getTime()) ? proposalDeadline : null,
        eventTiming: d.eventTiming || null,
        prizePoolText: d.prizePoolText || null,
        prizePoolUsd: 0,
        currency: "INR",
        eligibility: d.eligibility || null,
        minTeamSize: d.minTeamSize ?? null,
        maxTeamSize: d.maxTeamSize ?? null,
        themes: JSON.stringify(d.themes ?? []),
        requiredSkills: JSON.stringify(d.requiredSkills ?? []),
        difficulty: d.difficulty,
        registrationUrl: d.registrationUrl,
        websiteUrl: d.websiteUrl || d.registrationUrl,
        detailsUrl: d.detailsUrl || d.websiteUrl || d.registrationUrl,
        logoUrl: d.logoUrl || null,
        bannerUrl: d.bannerUrl || null,
        isCollegeEvent: d.isCollegeEvent,
        verified: false,
        verificationStatus: "UNVERIFIED",
        status: "UPCOMING",
        createdByUserId: user.id,
        isPublic: false, // Personal manual addition stays private to creator until submitted & approved via organiser portal
      },
    });

    await prisma.savedHackathon.create({
      data: { userId: user.id, hackathonId: created.id },
    });
    await prisma.registration.create({
      data: {
        userId: user.id,
        hackathonId: created.id,
        trackingStatus: "REGISTERED",
        currentStage: proposalDeadline ? "Idea / Proposal" : "Registered",
        trackOnDashboard: d.trackOnDashboard ?? true,
        personalNotes: d.personalNotes ?? null,
        registeredAt: new Date(),
      },
    });
    await scheduleDefaultRemindersForHackathon(user.id, created.id);

    return NextResponse.json({ hackathon: mapHackathonToDTO(created, { isSaved: true, trackingStatus: "PLANNING" }) }, { status: 201 });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("POST /api/hackathons error:", e);
    return NextResponse.json({ error: "Failed to add hackathon" }, { status: 500 });
  }
}

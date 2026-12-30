import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, requireRole } from "@/lib/auth";
import { buildFingerprint } from "@/lib/dedup";
import { extractLocationParts } from "@/lib/geo";
import { slugify } from "@/lib/utils";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const { id } = await context.params;
    const body = (await req.json()) as {
      decision?: "APPROVED" | "REJECTED" | "CHANGES_REQUESTED";
      adminNote?: string;
    };

    if (!body.decision || !["APPROVED", "REJECTED", "CHANGES_REQUESTED"].includes(body.decision)) {
      return NextResponse.json({ error: "Invalid decision" }, { status: 400 });
    }

    const sub = await prisma.eventSubmission.findUnique({ where: { id } });
    if (!sub) return NextResponse.json({ error: "Submission not found" }, { status: 404 });

    let hackathonId = sub.hackathonId;

    if (body.decision === "APPROVED" && !hackathonId) {
      const portalSource = await prisma.eventSource.findUnique({ where: { slug: "organiser-portal" } });
      const geo = extractLocationParts([sub.city, sub.state, sub.country, sub.location].filter(Boolean).join(", "));
      const fingerprint = buildFingerprint({
        title: sub.title,
        organiserName: sub.organiserName,
        startDate: sub.startDate,
        registrationUrl: sub.registrationUrl,
      });

      const dupCheck = await prisma.hackathon.findUnique({ where: { fingerprint } });
      if (dupCheck) {
        return NextResponse.json(
          { error: `Possible duplicate exists: "${dupCheck.title}" (${dupCheck.sourcePlatform}).` },
          { status: 409 }
        );
      }

      const uniqueSlug = `${slugify(sub.title) || "event"}-${Math.random().toString(36).slice(2, 6)}`;
      const created = await prisma.hackathon.create({
        data: {
          slug: uniqueSlug,
          title: sub.title,
          tagline: sub.tagline ?? `Submitted by ${sub.organiserName}`,
          description: sub.description,
          logoUrl: sub.logoUrl,
          bannerUrl: sub.bannerUrl,
          organiserName: sub.organiserName,
          sourceId: portalSource?.id ?? null,
          sourcePlatform: "Organiser Portal",
          externalId: sub.id,
          fingerprint,
          location: sub.mode === "ONLINE" ? "Online" : sub.location || [sub.city, sub.state, sub.country].filter(Boolean).join(", "),
          venue: sub.venue,
          city: sub.city || geo.city,
          state: sub.state || geo.state,
          country: sub.country || geo.country || "India",
          latitude: geo.lat,
          longitude: geo.lng,
          mode: sub.mode,
          isFree: sub.isFree,
          entryFee: sub.entryFee,
          startDate: sub.startDate,
          endDate: sub.endDate,
          registrationDeadline: sub.registrationDeadline,
          prizePoolText: sub.prizePoolText,
          prizePoolUsd: 0,
          currency: "INR",
          eligibility: sub.eligibility,
          minTeamSize: sub.minTeamSize,
          maxTeamSize: sub.maxTeamSize,
          themes: sub.themes,
          requiredSkills: sub.requiredSkills,
          difficulty: sub.difficulty,
          registrationUrl: sub.registrationUrl,
          websiteUrl: sub.websiteUrl || sub.registrationUrl,
          detailsUrl: sub.websiteUrl || sub.registrationUrl,
          isCollegeEvent: sub.isCollegeEvent,
          verified: true,
          verificationStatus: "VERIFIED",
          status: "UPCOMING",
          isPublic: true,
          lastVerifiedAt: new Date(),
        },
      });
      hackathonId = created.id;
    }

    const updated = await prisma.eventSubmission.update({
      where: { id },
      data: {
        status: body.decision,
        adminNote: body.adminNote ?? null,
        reviewedByUserId: admin.id,
        reviewedAt: new Date(),
        hackathonId,
      },
    });

    await prisma.notification.create({
      data: {
        userId: sub.submittedByUserId,
        hackathonId: hackathonId ?? null,
        title: `Submission ${body.decision.replace("_", " ").toLowerCase()}: ${sub.title}`,
        message:
          body.decision === "APPROVED"
            ? "Your hackathon has been verified and is now publicly visible on HackTrack!"
            : body.adminNote || "Please review the admin notes in your Organiser Portal.",
        type: "SUBMISSION",
        linkUrl: "/organiser",
      },
    });

    return NextResponse.json({ submission: updated });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("Admin submission PATCH error:", e);
    return NextResponse.json({ error: "Failed to review submission" }, { status: 500 });
  }
}

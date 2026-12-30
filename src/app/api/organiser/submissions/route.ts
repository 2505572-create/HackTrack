import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, requireUser } from "@/lib/auth";
import { manualHackathonSchema } from "@/lib/validation";

export async function GET() {
  try {
    const user = await requireUser();
    const submissions = await prisma.eventSubmission.findMany({
      where: user.role === "ADMIN" ? {} : { submittedByUserId: user.id },
      include: {
        hackathon: { select: { id: true, slug: true, viewsCount: true, savesCount: true, verified: true, status: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const stats = submissions.reduce(
      (acc, s) => {
        acc.total += 1;
        if (s.status === "PENDING") acc.pending += 1;
        if (s.status === "APPROVED") acc.approved += 1;
        if (s.hackathon) {
          acc.totalViews += s.hackathon.viewsCount;
          acc.totalSaves += s.hackathon.savesCount;
        }
        return acc;
      },
      { total: 0, pending: 0, approved: 0, totalViews: 0, totalSaves: 0 }
    );

    return NextResponse.json({ submissions, stats });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Failed to load submissions" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = manualHackathonSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }
    const d = parsed.data;

    // Upgrade student to ORGANISER automatically when submitting an event (if not admin)
    if (user.role === "STUDENT") {
      await prisma.user.update({ where: { id: user.id }, data: { role: "ORGANISER" } });
    }

    const submission = await prisma.eventSubmission.create({
      data: {
        submittedByUserId: user.id,
        title: d.title,
        organiserName: d.organiserName,
        description: d.description,
        location: d.location || [d.city, d.state, d.country].filter(Boolean).join(", ") || null,
        venue: d.venue || null,
        city: d.city || null,
        state: d.state || null,
        country: d.country || "India",
        mode: d.mode,
        isFree: d.isFree,
        entryFee: d.entryFee || null,
        startDate: d.startDate ? new Date(d.startDate) : null,
        endDate: d.endDate ? new Date(d.endDate) : null,
        registrationDeadline: d.registrationDeadline ? new Date(d.registrationDeadline) : null,
        prizePoolText: d.prizePoolText || null,
        eligibility: d.eligibility || null,
        minTeamSize: d.minTeamSize ?? null,
        maxTeamSize: d.maxTeamSize ?? null,
        themes: JSON.stringify(d.themes ?? []),
        requiredSkills: JSON.stringify(d.requiredSkills ?? []),
        difficulty: d.difficulty,
        isCollegeEvent: d.isCollegeEvent,
        registrationUrl: d.registrationUrl,
        websiteUrl: d.websiteUrl || null,
        logoUrl: d.logoUrl || null,
        bannerUrl: d.bannerUrl || null,
        status: "PENDING",
      },
    });

    await prisma.notification.create({
      data: {
        userId: user.id,
        title: "Event submitted for review",
        message: `Your hackathon "${submission.title}" has been queued for admin verification before going public.`,
        type: "SUBMISSION",
        linkUrl: "/organiser",
      },
    });

    return NextResponse.json({ submission }, { status: 201 });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("POST /api/organiser/submissions error:", e);
    return NextResponse.json({ error: "Failed to submit event" }, { status: 500 });
  }
}

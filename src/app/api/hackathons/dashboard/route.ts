import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mapHackathonToDTO } from "@/lib/hackathons";

/**
 * Dashboard API — Registered & Manually-Tracked Hackathons Only.
 * Does NOT return all discovered hackathons (those live in /explore).
 */
export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    const { searchParams } = new URL(req.url);
    const sort = searchParams.get("sort") || "nearest_deadline";

    if (!user) {
      return NextResponse.json({
        authenticated: false,
        stats: {
          registeredCount: 0,
          manualCount: 0,
          upcomingDeadlinesCount: 0,
          completedCount: 0,
        },
        trackedItems: [],
        upcomingDeadlines: [],
      });
    }

    const regRows = await prisma.registration.findMany({
      where: {
        userId: user.id,
        trackOnDashboard: true,
        OR: [
          { trackingStatus: { in: ["REGISTERED", "CONFIRMED", "COMPLETED"] } },
          { hackathon: { createdByUserId: user.id } },
        ],
      },
      include: { hackathon: true },
      orderBy: { updatedAt: "desc" },
    });

    const now = Date.now();

    const getNearestDeadlineMs = (h: (typeof regRows)[number]["hackathon"]): number | null => {
      const candidates = [h.proposalDeadline, h.registrationDeadline, h.startDate]
        .filter((d): d is Date => Boolean(d))
        .map((d) => d.getTime())
        .filter((t) => t >= now - 12 * 3600_000);
      if (candidates.length === 0) return null;
      return Math.min(...candidates);
    };

    const items = regRows.map((r) => {
      const dto = mapHackathonToDTO(r.hackathon, {
        trackingStatus: r.trackingStatus,
      });
      const nearestMs = getNearestDeadlineMs(r.hackathon);
      return {
        hackathon: dto,
        trackingStatus: r.trackingStatus,
        currentStage: r.currentStage,
        confirmationCode: r.confirmationCode,
        teamName: r.teamName,
        personalNotes: r.personalNotes,
        isManual: r.hackathon.createdByUserId === user.id,
        nearestDeadlineIso: nearestMs ? new Date(nearestMs).toISOString() : null,
      };
    });

    items.sort((a, b) => {
      if (sort === "event_date") {
        const aTime = a.hackathon.startDate ? new Date(a.hackathon.startDate).getTime() : Number.MAX_SAFE_INTEGER;
        const bTime = b.hackathon.startDate ? new Date(b.hackathon.startDate).getTime() : Number.MAX_SAFE_INTEGER;
        return aTime - bTime;
      }
      const aDl = a.nearestDeadlineIso ? new Date(a.nearestDeadlineIso).getTime() : Number.MAX_SAFE_INTEGER;
      const bDl = b.nearestDeadlineIso ? new Date(b.nearestDeadlineIso).getTime() : Number.MAX_SAFE_INTEGER;
      return aDl - bDl;
    });

    // Build flat list of upcoming deadlines across tracked hackathons (Proposal, Registration, Event Start)
    const upcomingDeadlines: Array<{
      id: string;
      hackathonId: string;
      slug: string;
      title: string;
      deadlineLabel: string;
      date: string;
      mode: string;
    }> = [];

    for (const item of items) {
      const h = item.hackathon;
      if (h.proposalDeadline && new Date(h.proposalDeadline).getTime() >= now - 12 * 3600_000) {
        upcomingDeadlines.push({
          id: `${h.id}-prop`,
          hackathonId: h.id,
          slug: h.slug,
          title: h.title,
          deadlineLabel: "Idea / Proposal Submission",
          date: h.proposalDeadline,
          mode: h.mode,
        });
      }
      if (h.registrationDeadline && new Date(h.registrationDeadline).getTime() >= now - 12 * 3600_000) {
        upcomingDeadlines.push({
          id: `${h.id}-reg`,
          hackathonId: h.id,
          slug: h.slug,
          title: h.title,
          deadlineLabel: "Registration Cutoff",
          date: h.registrationDeadline,
          mode: h.mode,
        });
      }
      if (h.startDate && new Date(h.startDate).getTime() >= now - 12 * 3600_000) {
        upcomingDeadlines.push({
          id: `${h.id}-start`,
          hackathonId: h.id,
          slug: h.slug,
          title: h.title,
          deadlineLabel: "Event Starts",
          date: h.startDate,
          mode: h.mode,
        });
      }
    }

    upcomingDeadlines.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    return NextResponse.json({
      authenticated: true,
      stats: {
        registeredCount: items.filter((x) => ["REGISTERED", "CONFIRMED"].includes(x.trackingStatus)).length,
        manualCount: items.filter((x) => x.isManual).length,
        upcomingDeadlinesCount: upcomingDeadlines.length,
        completedCount: items.filter((x) => x.trackingStatus === "COMPLETED").length,
      },
      trackedItems: items,
      upcomingDeadlines: upcomingDeadlines.slice(0, 8),
    });
  } catch (e) {
    console.error("GET /api/hackathons/dashboard error:", e);
    return NextResponse.json({ error: "Failed to load dashboard" }, { status: 500 });
  }
}

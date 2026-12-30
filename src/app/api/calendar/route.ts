import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    const { searchParams } = new URL(req.url);
    const scope = searchParams.get("scope") || (user ? "mine" : "all");

    let hackathons;
    if (scope === "mine" && user) {
      const [saved, regs] = await Promise.all([
        prisma.savedHackathon.findMany({ where: { userId: user.id }, select: { hackathonId: true } }),
        prisma.registration.findMany({ where: { userId: user.id }, select: { hackathonId: true } }),
      ]);
      const ids = Array.from(new Set([...saved.map((s) => s.hackathonId), ...regs.map((r) => r.hackathonId)]));
      hackathons = ids.length
        ? await prisma.hackathon.findMany({ where: { id: { in: ids } }, orderBy: { registrationDeadline: "asc" } })
        : [];
    } else {
      hackathons = await prisma.hackathon.findMany({
        where: { isPublic: true, status: { in: ["UPCOMING", "ONGOING"] } },
        orderBy: [{ registrationDeadline: "asc" }, { startDate: "asc" }],
        take: 150,
      });
    }

    const events: Array<{
      id: string;
      hackathonId: string;
      slug: string;
      title: string;
      type: "DEADLINE" | "START" | "END";
      date: string;
      mode: string;
      sourcePlatform: string;
      location: string | null;
      registrationUrl: string;
    }> = [];

    for (const h of hackathons) {
      if (h.registrationDeadline) {
        events.push({
          id: `${h.id}-dl`,
          hackathonId: h.id,
          slug: h.slug,
          title: h.title,
          type: "DEADLINE",
          date: h.registrationDeadline.toISOString(),
          mode: h.mode,
          sourcePlatform: h.sourcePlatform,
          location: h.location,
          registrationUrl: h.registrationUrl,
        });
      }
      if (h.startDate) {
        events.push({
          id: `${h.id}-start`,
          hackathonId: h.id,
          slug: h.slug,
          title: h.title,
          type: "START",
          date: h.startDate.toISOString(),
          mode: h.mode,
          sourcePlatform: h.sourcePlatform,
          location: h.location,
          registrationUrl: h.registrationUrl,
        });
      }
      if (h.endDate) {
        events.push({
          id: `${h.id}-end`,
          hackathonId: h.id,
          slug: h.slug,
          title: h.title,
          type: "END",
          date: h.endDate.toISOString(),
          mode: h.mode,
          sourcePlatform: h.sourcePlatform,
          location: h.location,
          registrationUrl: h.registrationUrl,
        });
      }
    }

    return NextResponse.json({ events, scope });
  } catch (e) {
    console.error("GET /api/calendar error:", e);
    return NextResponse.json({ error: "Failed to load calendar events" }, { status: 500 });
  }
}

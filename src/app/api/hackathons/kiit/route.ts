import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mapHackathonToDTO } from "@/lib/hackathons";

const KIIT_KEYWORDS = [
  "kiit",
  "kalinga institute",
  "kiit-du",
  "kiit university",
  "kiitfest",
  "kritarth",
  "msc kiit",
  "gfg kiit",
  "gdsc kiit",
  "fed kiit",
  "ecell kiit",
  "e-cell kiit",
  "konnect kiit",
];

export async function GET() {
  try {
    const user = await getCurrentUser();

    const rows = await prisma.hackathon.findMany({
      where: {
        AND: [
          user ? { OR: [{ isPublic: true }, { createdByUserId: user.id }] } : { isPublic: true },
          { status: { in: ["UPCOMING", "ONGOING"] } },
          {
            OR: KIIT_KEYWORDS.flatMap((kw) => [
              { title: { contains: kw } },
              { organiserName: { contains: kw } },
              { description: { contains: kw } },
              { venue: { contains: kw } },
              { location: { contains: kw } },
            ]),
          },
        ],
      },
      orderBy: [{ registrationDeadline: "asc" }, { createdAt: "desc" }],
      take: 100,
    });

    let savedSet = new Set<string>();
    const regMap = new Map<string, string>();
    if (user && rows.length > 0) {
      const ids = rows.map((r) => r.id);
      const [saved, regs] = await Promise.all([
        prisma.savedHackathon.findMany({
          where: { userId: user.id, hackathonId: { in: ids } },
          select: { hackathonId: true },
        }),
        prisma.registration.findMany({
          where: { userId: user.id, hackathonId: { in: ids } },
          select: { hackathonId: true, trackingStatus: true },
        }),
      ]);
      savedSet = new Set(saved.map((s) => s.hackathonId));
      for (const r of regs) regMap.set(r.hackathonId, r.trackingStatus);
    }

    const items = rows.map((r) =>
      mapHackathonToDTO(r, {
        isSaved: savedSet.has(r.id),
        trackingStatus: regMap.get(r.id) ?? null,
      })
    );

    return NextResponse.json({
      items,
      total: items.length,
    });
  } catch (e) {
    console.error("GET /api/hackathons/kiit error:", e);
    return NextResponse.json({ error: "Failed to load KIIT hackathons" }, { status: 500 });
  }
}

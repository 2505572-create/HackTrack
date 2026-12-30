import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, requireUser } from "@/lib/auth";
import { mapHackathonToDTO } from "@/lib/hackathons";
import { scheduleDefaultRemindersForHackathon } from "@/lib/reminders";

export async function GET() {
  try {
    const user = await requireUser();
    const rows = await prisma.savedHackathon.findMany({
      where: { userId: user.id },
      include: { hackathon: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({
      items: rows.map((r) => mapHackathonToDTO(r.hackathon, { isSaved: true })),
    });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Failed to load saved hackathons" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = (await req.json()) as { hackathonId?: string };
    if (!body.hackathonId) {
      return NextResponse.json({ error: "hackathonId required" }, { status: 400 });
    }

    const existing = await prisma.savedHackathon.findUnique({
      where: { userId_hackathonId: { userId: user.id, hackathonId: body.hackathonId } },
    });

    if (existing) {
      await prisma.$transaction([
        prisma.savedHackathon.delete({ where: { id: existing.id } }),
        prisma.hackathon.update({
          where: { id: body.hackathonId },
          data: { savesCount: { decrement: 1 } },
        }),
      ]);
      return NextResponse.json({ saved: false });
    }

    await prisma.$transaction([
      prisma.savedHackathon.create({
        data: { userId: user.id, hackathonId: body.hackathonId },
      }),
      prisma.hackathon.update({
        where: { id: body.hackathonId },
        data: { savesCount: { increment: 1 } },
      }),
    ]);

    // Auto-schedule smart reminders for saved hackathons
    await scheduleDefaultRemindersForHackathon(user.id, body.hackathonId);

    return NextResponse.json({ saved: true });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("POST /api/saved error:", e);
    return NextResponse.json({ error: "Failed to update saved state" }, { status: 500 });
  }
}

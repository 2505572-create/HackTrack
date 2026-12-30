import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, requireUser } from "@/lib/auth";
import { mapHackathonToDTO } from "@/lib/hackathons";
import { trackingSchema } from "@/lib/validation";
import { safeJsonParse } from "@/lib/utils";
import { scheduleDefaultRemindersForHackathon } from "@/lib/reminders";

export async function GET() {
  try {
    const user = await requireUser();
    const [savedRows, regRows, noteRows] = await Promise.all([
      prisma.savedHackathon.findMany({
        where: { userId: user.id },
        include: { hackathon: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.registration.findMany({
        where: { userId: user.id },
        include: { hackathon: true },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.userNote.findMany({ where: { userId: user.id } }),
    ]);

    const noteMap = new Map(noteRows.map((n) => [n.hackathonId, n.content]));
    const regMap = new Map(regRows.map((r) => [r.hackathonId, r]));
    const savedSet = new Set(savedRows.map((s) => s.hackathonId));

    const entries = new Map<string, {
      hackathon: ReturnType<typeof mapHackathonToDTO>;
      trackingStatus: string;
      currentStage: string;
      trackOnDashboard: boolean;
      externalClickedAt: string | null;
      registeredAt: string | null;
      confirmationCode: string | null;
      teamName: string | null;
      teamMembers: Array<{ name: string; email?: string; role?: string }>;
      personalNotes: string;
      isSaved: boolean;
      isManual: boolean;
      updatedAt: string;
    }>();

    for (const s of savedRows) {
      const reg = regMap.get(s.hackathonId);
      entries.set(s.hackathonId, {
        hackathon: mapHackathonToDTO(s.hackathon, { isSaved: true, trackingStatus: reg?.trackingStatus ?? "SAVED" }),
        trackingStatus: reg?.trackingStatus ?? "SAVED",
        currentStage: reg?.currentStage ?? "Saved",
        trackOnDashboard: reg?.trackOnDashboard ?? true,
        externalClickedAt: reg?.externalClickedAt?.toISOString() ?? null,
        registeredAt: reg?.registeredAt?.toISOString() ?? null,
        confirmationCode: reg?.confirmationCode ?? null,
        teamName: reg?.teamName ?? null,
        teamMembers: reg ? safeJsonParse(reg.teamMembers, []) : [],
        personalNotes: reg?.personalNotes ?? noteMap.get(s.hackathonId) ?? "",
        isSaved: true,
        isManual: s.hackathon.createdByUserId === user.id,
        updatedAt: (reg?.updatedAt ?? s.createdAt).toISOString(),
      });
    }

    for (const r of regRows) {
      if (!entries.has(r.hackathonId)) {
        entries.set(r.hackathonId, {
          hackathon: mapHackathonToDTO(r.hackathon, {
            isSaved: savedSet.has(r.hackathonId),
            trackingStatus: r.trackingStatus,
          }),
          trackingStatus: r.trackingStatus,
          currentStage: r.currentStage,
          trackOnDashboard: r.trackOnDashboard,
          externalClickedAt: r.externalClickedAt?.toISOString() ?? null,
          registeredAt: r.registeredAt?.toISOString() ?? null,
          confirmationCode: r.confirmationCode,
          teamName: r.teamName,
          teamMembers: safeJsonParse(r.teamMembers, []),
          personalNotes: r.personalNotes ?? noteMap.get(r.hackathonId) ?? "",
          isSaved: savedSet.has(r.hackathonId),
          isManual: r.hackathon.createdByUserId === user.id,
          updatedAt: r.updatedAt.toISOString(),
        });
      }
    }

    const all = Array.from(entries.values());
    const now = Date.now();

    return NextResponse.json({
      counts: {
        all: all.length,
        saved: all.filter((x) => x.isSaved).length,
        planning: all.filter((x) => x.trackingStatus === "PLANNING").length,
        registered: all.filter((x) => ["REGISTERED", "CONFIRMED"].includes(x.trackingStatus)).length,
        upcoming: all.filter((x) => x.hackathon.startDate && new Date(x.hackathon.startDate).getTime() > now && !["CANCELLED", "MISSED", "COMPLETED"].includes(x.trackingStatus)).length,
        ongoing: all.filter((x) => x.hackathon.status === "ONGOING" && !["CANCELLED", "MISSED", "COMPLETED"].includes(x.trackingStatus)).length,
        completed: all.filter((x) => x.trackingStatus === "COMPLETED").length,
        missed: all.filter((x) => ["MISSED", "CANCELLED"].includes(x.trackingStatus)).length,
      },
      items: all,
    });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("GET /api/tracking error:", e);
    return NextResponse.json({ error: "Failed to load tracked hackathons" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = trackingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }
    const d = parsed.data;

    // Crucial rule: clicking external register NEVER falsely marks user as REGISTERED
    if (d.action === "external_click") {
      const existing = await prisma.registration.findUnique({
        where: { userId_hackathonId: { userId: user.id, hackathonId: d.hackathonId } },
      });
      const rec = existing
        ? await prisma.registration.update({
            where: { id: existing.id },
            data: {
              externalClickedAt: new Date(),
              // Keep existing status if already registered/confirmed, otherwise stay PLANNING
              trackingStatus: existing.trackingStatus === "SAVED" ? "PLANNING" : existing.trackingStatus,
            },
          })
        : await prisma.registration.create({
            data: {
              userId: user.id,
              hackathonId: d.hackathonId,
              trackingStatus: "PLANNING",
              externalClickedAt: new Date(),
            },
          });
      await scheduleDefaultRemindersForHackathon(user.id, d.hackathonId);
      return NextResponse.json({ registration: rec, message: "Opened official registration page. Confirm manually once registered." });
    }

    if (d.action === "update_status" && d.trackingStatus) {
      const isNowReg = d.trackingStatus === "REGISTERED" || d.trackingStatus === "CONFIRMED";
      const rec = await prisma.registration.upsert({
        where: { userId_hackathonId: { userId: user.id, hackathonId: d.hackathonId } },
        create: {
          userId: user.id,
          hackathonId: d.hackathonId,
          trackingStatus: d.trackingStatus,
          currentStage: d.currentStage ?? (isNowReg ? "Registered" : d.trackingStatus),
          trackOnDashboard: d.trackOnDashboard ?? true,
          registeredAt: isNowReg ? new Date() : null,
          confirmationCode: d.confirmationCode ?? null,
        },
        update: {
          trackingStatus: d.trackingStatus,
          ...(d.currentStage !== undefined ? { currentStage: d.currentStage } : {}),
          ...(d.trackOnDashboard !== undefined ? { trackOnDashboard: d.trackOnDashboard } : {}),
          ...(isNowReg ? { registeredAt: new Date() } : {}),
          ...(d.confirmationCode !== undefined ? { confirmationCode: d.confirmationCode } : {}),
        },
      });
      await scheduleDefaultRemindersForHackathon(user.id, d.hackathonId);
      return NextResponse.json({ registration: rec });
    }

    if (d.action === "update_details") {
      const rec = await prisma.registration.upsert({
        where: { userId_hackathonId: { userId: user.id, hackathonId: d.hackathonId } },
        create: {
          userId: user.id,
          hackathonId: d.hackathonId,
          trackingStatus: d.trackingStatus ?? "PLANNING",
          currentStage: d.currentStage ?? "Registered",
          trackOnDashboard: d.trackOnDashboard ?? true,
          confirmationCode: d.confirmationCode ?? null,
          teamName: d.teamName ?? null,
          teamMembers: JSON.stringify(d.teamMembers ?? []),
          personalNotes: d.personalNotes ?? null,
        },
        update: {
          ...(d.trackingStatus ? { trackingStatus: d.trackingStatus } : {}),
          ...(d.currentStage !== undefined ? { currentStage: d.currentStage } : {}),
          ...(d.trackOnDashboard !== undefined ? { trackOnDashboard: d.trackOnDashboard } : {}),
          ...(d.confirmationCode !== undefined ? { confirmationCode: d.confirmationCode } : {}),
          ...(d.teamName !== undefined ? { teamName: d.teamName } : {}),
          ...(d.teamMembers !== undefined ? { teamMembers: JSON.stringify(d.teamMembers) } : {}),
          ...(d.personalNotes !== undefined ? { personalNotes: d.personalNotes } : {}),
        },
      });
      return NextResponse.json({ registration: rec });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("POST /api/tracking error:", e);
    return NextResponse.json({ error: "Failed to update tracking status" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(req.url);
    const hackathonId = searchParams.get("hackathonId");
    if (!hackathonId) {
      return NextResponse.json({ error: "hackathonId required" }, { status: 400 });
    }
    await prisma.$transaction([
      prisma.registration.deleteMany({ where: { userId: user.id, hackathonId } }),
      prisma.reminder.updateMany({
        where: { userId: user.id, hackathonId, status: "PENDING" },
        data: { status: "CANCELLED" },
      }),
    ]);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Failed to remove from tracking" }, { status: 500 });
  }
}

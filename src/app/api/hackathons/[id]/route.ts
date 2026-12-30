import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, requireUser, AuthError } from "@/lib/auth";
import { mapHackathonToDTO } from "@/lib/hackathons";
import { manualHackathonSchema } from "@/lib/validation";
import { scheduleDefaultRemindersForHackathon } from "@/lib/reminders";
import { safeJsonParse } from "@/lib/utils";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getCurrentUser();

    const hackathon = await prisma.hackathon.findFirst({
      where: {
        OR: [{ id }, { slug: id }],
      },
      include: {
        source: { select: { name: true, type: true, baseUrl: true, termsNote: true } },
      },
    });

    if (!hackathon) {
      return NextResponse.json({ error: "Hackathon not found" }, { status: 404 });
    }
    if (!hackathon.isPublic && hackathon.createdByUserId !== user?.id && user?.role !== "ADMIN") {
      return NextResponse.json({ error: "Hackathon not found" }, { status: 404 });
    }

    await prisma.hackathon.update({
      where: { id: hackathon.id },
      data: { viewsCount: { increment: 1 } },
    }).catch(() => {});

    let isSaved = false;
    let registration: {
      trackingStatus: string;
      externalClickedAt: string | null;
      registeredAt: string | null;
      confirmationCode: string | null;
      teamName: string | null;
      teamMembers: Array<{ name: string; email?: string; role?: string }>;
      personalNotes: string | null;
    } | null = null;
    let noteContent = "";
    let reminders: Array<{ id: string; triggerType: string; channel: string; scheduledFor: string; status: string; message: string | null }> = [];

    if (user) {
      const [saved, reg, note, rems] = await Promise.all([
        prisma.savedHackathon.findUnique({ where: { userId_hackathonId: { userId: user.id, hackathonId: hackathon.id } } }),
        prisma.registration.findUnique({ where: { userId_hackathonId: { userId: user.id, hackathonId: hackathon.id } } }),
        prisma.userNote.findUnique({ where: { userId_hackathonId: { userId: user.id, hackathonId: hackathon.id } } }),
        prisma.reminder.findMany({ where: { userId: user.id, hackathonId: hackathon.id }, orderBy: { scheduledFor: "asc" } }),
      ]);
      isSaved = Boolean(saved);
      if (reg) {
        registration = {
          trackingStatus: reg.trackingStatus,
          externalClickedAt: reg.externalClickedAt?.toISOString() ?? null,
          registeredAt: reg.registeredAt?.toISOString() ?? null,
          confirmationCode: reg.confirmationCode,
          teamName: reg.teamName,
          teamMembers: safeJsonParse(reg.teamMembers, []),
          personalNotes: reg.personalNotes,
        };
      }
      noteContent = note?.content ?? "";
      reminders = rems.map((r) => ({
        id: r.id,
        triggerType: r.triggerType,
        channel: r.channel,
        scheduledFor: r.scheduledFor.toISOString(),
        status: r.status,
        message: r.message,
      }));
    }

    return NextResponse.json({
      hackathon: mapHackathonToDTO(hackathon, { isSaved, trackingStatus: registration?.trackingStatus ?? null }),
      source: hackathon.source,
      registration,
      noteContent,
      reminders,
    });
  } catch (e) {
    console.error("GET /api/hackathons/[id] error:", e);
    return NextResponse.json({ error: "Failed to load hackathon" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const existing = await prisma.hackathon.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (existing.createdByUserId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = manualHackathonSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }
    const d = parsed.data;

    const updated = await prisma.hackathon.update({
      where: { id },
      data: {
        ...(d.title ? { title: d.title } : {}),
        ...(d.organiserName ? { organiserName: d.organiserName } : {}),
        ...(d.description ? { description: d.description } : {}),
        ...(d.mode ? { mode: d.mode } : {}),
        ...(d.city !== undefined ? { city: d.city } : {}),
        ...(d.state !== undefined ? { state: d.state } : {}),
        ...(d.eventTiming !== undefined ? { eventTiming: d.eventTiming } : {}),
        ...(d.themes ? { themes: JSON.stringify(d.themes) } : {}),
        ...(d.registrationUrl ? { registrationUrl: d.registrationUrl, websiteUrl: d.websiteUrl || d.registrationUrl } : {}),
        ...(d.startDate !== undefined ? { startDate: d.startDate ? new Date(d.startDate) : null } : {}),
        ...(d.endDate !== undefined ? { endDate: d.endDate ? new Date(d.endDate) : null } : {}),
        ...(d.registrationDeadline !== undefined
          ? { registrationDeadline: d.registrationDeadline ? new Date(d.registrationDeadline) : null }
          : {}),
        ...(d.proposalDeadline !== undefined
          ? { proposalDeadline: d.proposalDeadline ? new Date(d.proposalDeadline) : null }
          : {}),
      },
    });

    if (d.trackOnDashboard !== undefined || d.personalNotes !== undefined) {
      await prisma.registration.updateMany({
        where: { userId: user.id, hackathonId: id },
        data: {
          ...(d.trackOnDashboard !== undefined ? { trackOnDashboard: d.trackOnDashboard } : {}),
          ...(d.personalNotes !== undefined ? { personalNotes: d.personalNotes } : {}),
        },
      });
    }

    await scheduleDefaultRemindersForHackathon(user.id, id);
    return NextResponse.json({ hackathon: mapHackathonToDTO(updated) });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("PATCH /api/hackathons/[id] error:", e);
    return NextResponse.json({ error: "Failed to update hackathon" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const h = await prisma.hackathon.findUnique({ where: { id } });
    if (!h) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (h.createdByUserId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    await prisma.hackathon.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Failed to delete hackathon" }, { status: 500 });
  }
}

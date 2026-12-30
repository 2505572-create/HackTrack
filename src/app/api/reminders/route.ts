import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, requireUser } from "@/lib/auth";
import { reminderSchema } from "@/lib/validation";

export async function GET() {
  try {
    const user = await requireUser();
    const reminders = await prisma.reminder.findMany({
      where: { userId: user.id },
      include: {
        hackathon: { select: { id: true, slug: true, title: true, registrationDeadline: true, startDate: true } },
      },
      orderBy: { scheduledFor: "asc" },
      take: 100,
    });
    return NextResponse.json({ reminders });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Failed to load reminders" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = reminderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid reminder" }, { status: 400 });
    }
    const d = parsed.data;
    const h = await prisma.hackathon.findUnique({ where: { id: d.hackathonId } });
    if (!h) return NextResponse.json({ error: "Hackathon not found" }, { status: 404 });

    let scheduledFor: Date | null = null;
    if (d.triggerType === "CUSTOM" && d.scheduledFor) {
      scheduledFor = new Date(d.scheduledFor);
    } else if (d.triggerType === "REG_DEADLINE_7D" && h.registrationDeadline) {
      scheduledFor = new Date(h.registrationDeadline.getTime() - 7 * 86400_000);
    } else if (d.triggerType === "REG_DEADLINE_1D" && h.registrationDeadline) {
      scheduledFor = new Date(h.registrationDeadline.getTime() - 86400_000);
    } else if (d.triggerType === "REG_DEADLINE_TODAY" && h.registrationDeadline) {
      scheduledFor = new Date(h.registrationDeadline.getTime() - 3 * 3600_000);
    } else if (d.triggerType === "EVENT_7D" && h.startDate) {
      scheduledFor = new Date(h.startDate.getTime() - 7 * 86400_000);
    } else if (d.triggerType === "EVENT_1D" && h.startDate) {
      scheduledFor = new Date(h.startDate.getTime() - 86400_000);
    }

    if (!scheduledFor || Number.isNaN(scheduledFor.getTime())) {
      return NextResponse.json({ error: "No matching date available for this reminder. Choose a custom date." }, { status: 400 });
    }

    const reminder = await prisma.reminder.create({
      data: {
        userId: user.id,
        hackathonId: h.id,
        triggerType: d.triggerType,
        channel: d.channel,
        scheduledFor,
        message: d.message || `Reminder for ${h.title}`,
        status: "PENDING",
      },
    });
    return NextResponse.json({ reminder }, { status: 201 });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Failed to create reminder" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
    const existing = await prisma.reminder.findUnique({ where: { id } });
    if (!existing || existing.userId !== user.id) {
      return NextResponse.json({ error: "Reminder not found" }, { status: 404 });
    }
    await prisma.reminder.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Failed to delete reminder" }, { status: 500 });
  }
}

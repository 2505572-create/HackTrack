import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, requireUser } from "@/lib/auth";
import { manualHackathonSchema } from "@/lib/validation";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const existing = await prisma.eventSubmission.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (existing.submittedByUserId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = manualHackathonSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }
    const d = parsed.data;

    const updated = await prisma.eventSubmission.update({
      where: { id },
      data: {
        ...(d.title ? { title: d.title } : {}),
        ...(d.organiserName ? { organiserName: d.organiserName } : {}),
        ...(d.description ? { description: d.description } : {}),
        ...(d.mode ? { mode: d.mode } : {}),
        ...(d.city !== undefined ? { city: d.city } : {}),
        ...(d.state !== undefined ? { state: d.state } : {}),
        ...(d.venue !== undefined ? { venue: d.venue } : {}),
        ...(d.registrationDeadline !== undefined
          ? { registrationDeadline: d.registrationDeadline ? new Date(d.registrationDeadline) : null }
          : {}),
        ...(d.startDate !== undefined ? { startDate: d.startDate ? new Date(d.startDate) : null } : {}),
        ...(d.endDate !== undefined ? { endDate: d.endDate ? new Date(d.endDate) : null } : {}),
        ...(d.prizePoolText !== undefined ? { prizePoolText: d.prizePoolText } : {}),
        ...(d.registrationUrl ? { registrationUrl: d.registrationUrl } : {}),
        ...(d.logoUrl !== undefined ? { logoUrl: d.logoUrl || null } : {}),
        ...(d.bannerUrl !== undefined ? { bannerUrl: d.bannerUrl || null } : {}),
        status: existing.status === "CHANGES_REQUESTED" ? "PENDING" : existing.status,
      },
    });

    // If already published, mirror deadline/title updates to live hackathon
    if (existing.hackathonId) {
      await prisma.hackathon.update({
        where: { id: existing.hackathonId },
        data: {
          title: updated.title,
          description: updated.description,
          registrationDeadline: updated.registrationDeadline,
          startDate: updated.startDate,
          endDate: updated.endDate,
          prizePoolText: updated.prizePoolText,
          registrationUrl: updated.registrationUrl,
          logoUrl: updated.logoUrl,
          bannerUrl: updated.bannerUrl,
        },
      }).catch(() => {});
    }

    return NextResponse.json({ submission: updated });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Failed to update submission" }, { status: 500 });
  }
}

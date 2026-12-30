import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, requireUser, toSafeUser } from "@/lib/auth";
import { profileSchema } from "@/lib/validation";

export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json({ user });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Failed to load profile" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = profileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }
    const d = parsed.data;

    if (d.name || d.timezone) {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          ...(d.name ? { name: d.name } : {}),
          ...(d.timezone ? { timezone: d.timezone } : {}),
        },
      });
    }

    await prisma.studentProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        college: d.college ?? null,
        degree: d.degree ?? null,
        year: d.year ?? null,
        city: d.city ?? null,
        state: d.state ?? null,
        country: d.country ?? "India",
        interests: JSON.stringify(d.interests ?? []),
        preferredMode: d.preferredMode ?? "BOTH",
        bio: d.bio ?? null,
        githubUrl: d.githubUrl || null,
        linkedinUrl: d.linkedinUrl || null,
        reminderInApp: d.reminderInApp ?? true,
        notificationsEnabled: d.notificationsEnabled ?? true,
        reminderEmail: d.reminderEmail ?? true,
        reminderPush: d.reminderPush ?? false,
        preferredNotifyTime: d.preferredNotifyTime ?? "09:00",
        reminderDaysBefore: JSON.stringify(d.reminderDaysBefore ?? [7, 3, 1, 0]),
        onboardingDone: d.onboardingDone ?? true,
      },
      update: {
        ...(d.college !== undefined ? { college: d.college } : {}),
        ...(d.degree !== undefined ? { degree: d.degree } : {}),
        ...(d.year !== undefined ? { year: d.year } : {}),
        ...(d.city !== undefined ? { city: d.city } : {}),
        ...(d.state !== undefined ? { state: d.state } : {}),
        ...(d.country !== undefined ? { country: d.country } : {}),
        ...(d.interests !== undefined ? { interests: JSON.stringify(d.interests) } : {}),
        ...(d.preferredMode !== undefined ? { preferredMode: d.preferredMode } : {}),
        ...(d.bio !== undefined ? { bio: d.bio } : {}),
        ...(d.githubUrl !== undefined ? { githubUrl: d.githubUrl || null } : {}),
        ...(d.linkedinUrl !== undefined ? { linkedinUrl: d.linkedinUrl || null } : {}),
        ...(d.reminderInApp !== undefined ? { reminderInApp: d.reminderInApp } : {}),
        ...(d.notificationsEnabled !== undefined ? { notificationsEnabled: d.notificationsEnabled } : {}),
        ...(d.reminderEmail !== undefined ? { reminderEmail: d.reminderEmail } : {}),
        ...(d.reminderPush !== undefined ? { reminderPush: d.reminderPush } : {}),
        ...(d.preferredNotifyTime !== undefined ? { preferredNotifyTime: d.preferredNotifyTime } : {}),
        ...(d.reminderDaysBefore !== undefined ? { reminderDaysBefore: JSON.stringify(d.reminderDaysBefore) } : {}),
        ...(d.onboardingDone !== undefined ? { onboardingDone: d.onboardingDone } : {}),
      },
    });

    const updated = await prisma.user.findUnique({
      where: { id: user.id },
      include: { profile: true },
    });
    return NextResponse.json({ user: updated ? toSafeUser(updated) : null });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("Profile PATCH error:", e);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}

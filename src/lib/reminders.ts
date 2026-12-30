import { prisma } from "./prisma";
import { sendEmail } from "./email";
import { sendPushToUser } from "./push";
import { safeJsonParse } from "./utils";

function formatExactDateTime(date: Date, timezone: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: timezone || "Asia/Kolkata",
    }).format(date);
  } catch {
    return date.toLocaleString("en-IN");
  }
}

function buildMilestoneLabel(daysBefore: number): string {
  if (daysBefore === 0) return "today";
  if (daysBefore === 1) return "tomorrow";
  return `in ${daysBefore} days`;
}

function buildTriggerType(daysBefore: number): string {
  if (daysBefore === 0) return "DEADLINE_TODAY";
  return `DEADLINE_${daysBefore}D`;
}

function applyPreferredTime(targetDate: Date, preferredHHMM: string, daysBefore: number): Date {
  // On deadline day itself, alert 3 hours before cutoff (or preferred time if earlier)
  if (daysBefore === 0) {
    return new Date(targetDate.getTime() - 3 * 3600_000);
  }
  const d = new Date(targetDate.getTime() - daysBefore * 86400_000);
  const [hhStr, mmStr] = (preferredHHMM || "09:00").split(":");
  const hh = Number.parseInt(hhStr, 10);
  const mm = Number.parseInt(mmStr, 10);
  if (Number.isFinite(hh) && Number.isFinite(mm)) {
    // Adjust local-ish UTC offset cleanly; cron runs every 30 min so exact hour+min works great
    d.setHours(hh, mm, 0, 0);
  }
  return d;
}

export async function scheduleDefaultRemindersForHackathon(userId: string, hackathonId: string) {
  const [user, hackathon] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, include: { profile: true } }),
    prisma.hackathon.findUnique({ where: { id: hackathonId } }),
  ]);
  if (!user || !hackathon) return 0;

  // Respect global notifications toggle
  if (user.profile && user.profile.notificationsEnabled === false) {
    return 0;
  }

  const milestones = safeJsonParse<number[]>(user.profile?.reminderDaysBefore, [7, 3, 1, 0]);
  const preferredTime = user.profile?.preferredNotifyTime || "09:00";
  const tz = user.timezone || "Asia/Kolkata";
  const now = Date.now();

  const deadlines: Array<{ type: "PROPOSAL" | "REGISTRATION" | "EVENT"; label: string; date: Date }> = [];
  if (hackathon.proposalDeadline) {
    deadlines.push({
      type: "PROPOSAL",
      label: "idea proposal submission deadline",
      date: hackathon.proposalDeadline,
    });
  }
  if (hackathon.registrationDeadline) {
    deadlines.push({
      type: "REGISTRATION",
      label: "registration deadline",
      date: hackathon.registrationDeadline,
    });
  }
  if (hackathon.startDate) {
    deadlines.push({
      type: "EVENT",
      label: "event start",
      date: hackathon.startDate,
    });
  }

  // Determine active channels
  const channels: Array<"IN_APP" | "EMAIL" | "PUSH"> = [];
  if (user.profile?.reminderInApp !== false) channels.push("IN_APP");
  if (user.profile?.reminderEmail) channels.push("EMAIL");
  if (user.profile?.reminderPush) channels.push("PUSH");
  if (channels.length === 0) channels.push("IN_APP");

  let created = 0;

  for (const dl of deadlines) {
    for (const daysBefore of milestones) {
      const scheduled = applyPreferredTime(dl.date, preferredTime, daysBefore);
      if (scheduled.getTime() <= now) continue;

      const triggerType = buildTriggerType(daysBefore);
      const exactStr = formatExactDateTime(dl.date, tz);
      const whenWord = buildMilestoneLabel(daysBefore);
      const message = `🚨 Deadline Alert!\n${hackathon.title}\nYour ${dl.label} is ${whenWord} (${exactStr}). Don't miss your opportunity!`;

      for (const channel of channels) {
        // DB unique constraint [userId, hackathonId, triggerType, deadlineType, channel] prevents duplicates
        try {
          const exists = await prisma.reminder.findFirst({
            where: {
              userId,
              hackathonId,
              triggerType,
              deadlineType: dl.type,
              channel,
            },
          });
          if (!exists) {
            await prisma.reminder.create({
              data: {
                userId,
                hackathonId,
                triggerType,
                deadlineType: dl.type,
                channel,
                scheduledFor: scheduled,
                message,
                status: "PENDING",
              },
            });
            created += 1;
          }
        } catch {
          // Unique constraint collision safely ignored
        }
      }
    }
  }

  return created;
}

export async function processDueReminders(): Promise<{
  processed: number;
  emailsSent: number;
  pushesSent: number;
}> {
  const now = new Date();
  const due = await prisma.reminder.findMany({
    where: {
      status: "PENDING",
      scheduledFor: { lte: now },
    },
    include: {
      user: { include: { profile: true } },
      hackathon: true,
    },
    take: 150,
  });

  let processed = 0;
  let emailsSent = 0;
  let pushesSent = 0;

  for (const r of due) {
    if (r.user.profile?.notificationsEnabled === false) {
      await prisma.reminder.update({ where: { id: r.id }, data: { status: "CANCELLED" } });
      continue;
    }

    const title = `🚨 Deadline Alert! ${r.hackathon.title}`;
    const msg =
      r.message ||
      `Your ${r.deadlineType.toLowerCase()} deadline for ${r.hackathon.title} is approaching.`;
    const detailUrl = `/hackathons/${r.hackathon.slug}`;

    if (r.channel === "IN_APP" && r.user.profile?.reminderInApp !== false) {
      await prisma.notification.create({
        data: {
          userId: r.userId,
          hackathonId: r.hackathonId,
          title,
          message: msg,
          type: r.deadlineType === "EVENT" ? "EVENT" : "DEADLINE",
          channel: "IN_APP",
          linkUrl: detailUrl,
        },
      });
    }

    if (r.channel === "PUSH" && r.user.profile?.reminderPush) {
      const pushRes = await sendPushToUser(r.userId, {
        title,
        body: msg,
        url: detailUrl,
        tag: `ht-${r.hackathonId}-${r.deadlineType}-${r.triggerType}`,
      });
      pushesSent += pushRes.sent;
    }

    if (r.channel === "EMAIL" && r.user.profile?.reminderEmail && r.user.email) {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      const result = await sendEmail({
        to: r.user.email,
        subject: title,
        html: `<div style="font-family:Inter,sans-serif;max-width:560px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px;">
          <h2 style="margin:0 0 12px;color:#111827;">${title}</h2>
          <p style="color:#374151;line-height:1.6;white-space:pre-line;">${msg}</p>
          <a href="${appUrl}${detailUrl}" style="display:inline-block;margin-top:16px;padding:10px 18px;background:#4f46e5;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">View Hackathon Details</a>
        </div>`,
        text: `${title}\n\n${msg}\n\nView: ${appUrl}${detailUrl}`,
      });
      if (result.sent) emailsSent += 1;
    }

    await prisma.reminder.update({
      where: { id: r.id },
      data: { status: "SENT", sentAt: new Date() },
    });
    processed += 1;
  }

  return { processed, emailsSent, pushesSent };
}

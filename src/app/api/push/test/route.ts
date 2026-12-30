import { NextResponse } from "next/server";
import { AuthError, requireUser } from "@/lib/auth";
import { sendPushToUser } from "@/lib/push";

export async function POST() {
  try {
    const user = await requireUser();
    const result = await sendPushToUser(user.id, {
      title: "🚨 Deadline Alert! HackTrack Test",
      body: "Push notifications are active! You'll receive alerts 7d, 3d, 1d, and on deadline day.",
      url: "/dashboard",
      tag: "hacktrack-test",
    });

    if (result.sent === 0) {
      return NextResponse.json(
        { error: "No active browser push subscription found on this device. Enable push notifications first." },
        { status: 400 }
      );
    }
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Failed to send test push" }, { status: 500 });
  }
}

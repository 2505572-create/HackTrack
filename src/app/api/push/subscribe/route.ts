import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, requireUser } from "@/lib/auth";
import { getVapidPublicKey } from "@/lib/push";

export async function GET() {
  return NextResponse.json({
    publicKey: getVapidPublicKey(),
    supported: Boolean(getVapidPublicKey()),
  });
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = (await req.json()) as {
      endpoint?: string;
      keys?: { p256dh?: string; auth?: string };
    };

    if (!body.endpoint || !body.keys?.p256dh || !body.keys?.auth) {
      return NextResponse.json({ error: "Invalid push subscription payload" }, { status: 400 });
    }

    await prisma.pushSubscription.upsert({
      where: { endpoint: body.endpoint },
      create: {
        userId: user.id,
        endpoint: body.endpoint,
        p256dh: body.keys.p256dh,
        auth: body.keys.auth,
        userAgent: req.headers.get("user-agent") || null,
      },
      update: {
        userId: user.id,
        p256dh: body.keys.p256dh,
        auth: body.keys.auth,
      },
    });

    await prisma.studentProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id, reminderPush: true },
      update: { reminderPush: true },
    });

    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("Push subscribe error:", e);
    return NextResponse.json({ error: "Failed to save push subscription" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser();
    const body = (await req.json()) as { endpoint?: string };
    if (body.endpoint) {
      await prisma.pushSubscription.deleteMany({
        where: { userId: user.id, endpoint: body.endpoint },
      });
    } else {
      await prisma.pushSubscription.deleteMany({ where: { userId: user.id } });
    }
    await prisma.studentProfile.updateMany({
      where: { userId: user.id },
      data: { reminderPush: false },
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Failed to unsubscribe" }, { status: 500 });
  }
}

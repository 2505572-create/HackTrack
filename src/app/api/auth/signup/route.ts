import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createSession, hashPassword, toSafeUser } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { signupSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`signup:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many signup attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email,
        passwordHash: hashPassword(parsed.data.password),
        role: parsed.data.role,
        timezone: parsed.data.timezone,
        profile: {
          create: {
            country: "India",
            preferredMode: "BOTH",
            interests: "[]",
          },
        },
      },
      include: { profile: true },
    });

    await prisma.notification.create({
      data: {
        userId: user.id,
        title: "Welcome to HackTrack!",
        message: "Complete your student profile with your city and interests to get tailored hackathon recommendations.",
        type: "SYSTEM",
        linkUrl: "/profile",
      },
    });

    await createSession(user.id, {
      userAgent: req.headers.get("user-agent"),
      ipAddress: ip,
    });

    return NextResponse.json({ user: toSafeUser(user) }, { status: 201 });
  } catch (e) {
    console.error("Signup error:", e);
    return NextResponse.json({ error: "Unable to create account." }, { status: 500 });
  }
}

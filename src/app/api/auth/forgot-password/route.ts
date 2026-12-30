import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateSecureToken, hashToken } from "@/lib/auth";
import { sendEmail } from "@/lib/email";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { forgotPasswordSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`forgot:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests. Please wait." }, { status: 429 });
    }

    const body = await req.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });

    let devResetUrl: string | undefined;
    if (user) {
      const rawToken = generateSecureToken(24);
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

      await prisma.passwordResetToken.create({
        data: { userId: user.id, tokenHash, expiresAt },
      });

      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      const resetUrl = `${appUrl}/reset-password?token=${rawToken}`;

      const emailRes = await sendEmail({
        to: user.email,
        subject: "Reset your HackTrack password",
        html: `<p>Click below to reset your HackTrack password (expires in 1 hour):</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
        text: `Reset your HackTrack password: ${resetUrl}`,
      });

      if (!emailRes.sent && process.env.NODE_ENV !== "production") {
        devResetUrl = resetUrl;
      }
    }

    return NextResponse.json({
      message: "If an account exists for that email, a password reset link has been sent.",
      ...(devResetUrl ? { devResetUrl } : {}),
    });
  } catch (e) {
    console.error("Forgot password error:", e);
    return NextResponse.json({ error: "Unable to process request." }, { status: 500 });
  }
}

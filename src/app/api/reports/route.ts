import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, requireUser } from "@/lib/auth";
import { reportSchema } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = reportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid report" }, { status: 400 });
    }
    const h = await prisma.hackathon.findUnique({ where: { id: parsed.data.hackathonId } });
    if (!h) return NextResponse.json({ error: "Hackathon not found" }, { status: 404 });

    const report = await prisma.report.create({
      data: {
        userId: user.id,
        hackathonId: h.id,
        reason: parsed.data.reason,
        details: parsed.data.details,
      },
    });
    return NextResponse.json({ report }, { status: 201 });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Failed to submit report" }, { status: 500 });
  }
}

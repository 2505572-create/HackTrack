import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, requireUser } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = (await req.json()) as { hackathonId?: string; content?: string };
    if (!body.hackathonId || typeof body.content !== "string") {
      return NextResponse.json({ error: "hackathonId and content are required" }, { status: 400 });
    }
    const content = body.content.slice(0, 5000);
    const note = await prisma.userNote.upsert({
      where: { userId_hackathonId: { userId: user.id, hackathonId: body.hackathonId } },
      create: { userId: user.id, hackathonId: body.hackathonId, content },
      update: { content },
    });
    return NextResponse.json({ note });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Failed to save note" }, { status: 500 });
  }
}

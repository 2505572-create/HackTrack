import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, requireRole } from "@/lib/auth";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireRole(["ADMIN"]);
    const { id } = await context.params;
    const body = (await req.json()) as {
      verified?: boolean;
      featured?: boolean;
      status?: "UPCOMING" | "ONGOING" | "ARCHIVED";
    };
    const updated = await prisma.hackathon.update({
      where: { id },
      data: {
        ...(body.verified !== undefined
          ? {
              verified: body.verified,
              verificationStatus: body.verified ? "VERIFIED" : "UNVERIFIED",
              lastVerifiedAt: new Date(),
            }
          : {}),
        ...(body.featured !== undefined ? { featured: body.featured } : {}),
        ...(body.status ? { status: body.status } : {}),
      },
    });
    return NextResponse.json({ hackathon: updated });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Failed to update hackathon" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireRole(["ADMIN"]);
    const { id } = await context.params;
    await prisma.hackathon.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Failed to delete hackathon" }, { status: 500 });
  }
}

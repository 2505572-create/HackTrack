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
    const body = (await req.json()) as { status?: "RESOLVED" | "DISMISSED"; adminNote?: string };
    if (!body.status || !["RESOLVED", "DISMISSED"].includes(body.status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }
    const updated = await prisma.report.update({
      where: { id },
      data: { status: body.status, adminNote: body.adminNote ?? null, resolvedAt: new Date() },
    });
    return NextResponse.json({ report: updated });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Failed to update report" }, { status: 500 });
  }
}

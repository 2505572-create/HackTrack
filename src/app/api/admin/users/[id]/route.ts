import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, requireRole } from "@/lib/auth";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const { id } = await context.params;
    const body = (await req.json()) as { role?: "STUDENT" | "ORGANISER" | "ADMIN" };
    if (!body.role || !["STUDENT", "ORGANISER", "ADMIN"].includes(body.role)) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }
    if (id === admin.id && body.role !== "ADMIN") {
      return NextResponse.json({ error: "You cannot demote your own admin account." }, { status: 400 });
    }
    const updated = await prisma.user.update({
      where: { id },
      data: { role: body.role },
      select: { id: true, name: true, email: true, role: true },
    });
    return NextResponse.json({ user: updated });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Failed to update user role" }, { status: 500 });
  }
}

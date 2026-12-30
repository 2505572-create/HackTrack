import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, requireRole } from "@/lib/auth";
import { archiveExpiredHackathons, runAllEnabledSources, runIngestionForSource } from "@/lib/ingestion";

export async function GET() {
  try {
    await requireRole(["ADMIN"]);
    const sources = await prisma.eventSource.findMany({ orderBy: { name: "asc" } });
    return NextResponse.json({ sources });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    return NextResponse.json({ error: "Failed to load sources" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await requireRole(["ADMIN"]);
    const body = (await req.json()) as {
      action: "sync_all" | "sync_one" | "archive_expired" | "toggle_source";
      slug?: string;
      enabled?: boolean;
      baseUrl?: string;
    };

    if (body.action === "sync_all") {
      const result = await runAllEnabledSources();
      return NextResponse.json({ ok: true, ...result });
    }
    if (body.action === "sync_one" && body.slug) {
      const result = await runIngestionForSource(body.slug);
      return NextResponse.json({ ok: true, result });
    }
    if (body.action === "archive_expired") {
      const archived = await archiveExpiredHackathons();
      return NextResponse.json({ ok: true, archived });
    }
    if (body.action === "toggle_source" && body.slug) {
      const updated = await prisma.eventSource.update({
        where: { slug: body.slug },
        data: {
          ...(body.enabled !== undefined ? { enabled: body.enabled } : {}),
          ...(body.baseUrl !== undefined ? { baseUrl: body.baseUrl } : {}),
        },
      });
      return NextResponse.json({ ok: true, source: updated });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("Admin sources POST error:", e);
    return NextResponse.json({ error: "Operation failed" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, requireRole } from "@/lib/auth";
import { findPotentialDuplicates } from "@/lib/dedup";
import { ensureDefaultSourcesAndCategories } from "@/lib/ingestion";

export async function GET() {
  try {
    await requireRole(["ADMIN"]);
    await ensureDefaultSourcesAndCategories();

    const [
      totalUsers,
      totalHackathons,
      archivedHackathons,
      pendingSubmissions,
      openReports,
      submissions,
      reports,
      sources,
      syncLogs,
      users,
      activeHackathonsForDup,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.hackathon.count({ where: { status: { in: ["UPCOMING", "ONGOING"] } } }),
      prisma.hackathon.count({ where: { status: "ARCHIVED" } }),
      prisma.eventSubmission.count({ where: { status: "PENDING" } }),
      prisma.report.count({ where: { status: "OPEN" } }),
      prisma.eventSubmission.findMany({
        include: { submittedBy: { select: { name: true, email: true } } },
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
        take: 50,
      }),
      prisma.report.findMany({
        include: {
          user: { select: { name: true, email: true } },
          hackathon: { select: { id: true, slug: true, title: true, sourcePlatform: true, verified: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.eventSource.findMany({
        include: { _count: { select: { hackathons: true } } },
        orderBy: { name: "asc" },
      }),
      prisma.syncLog.findMany({
        include: { source: { select: { name: true, slug: true } } },
        orderBy: { startedAt: "desc" },
        take: 20,
      }),
      prisma.user.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
          _count: { select: { savedHackathons: true, registrations: true, submissions: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.hackathon.findMany({
        where: { status: { in: ["UPCOMING", "ONGOING"] } },
        select: {
          id: true,
          title: true,
          organiserName: true,
          sourcePlatform: true,
          startDate: true,
          registrationUrl: true,
          verified: true,
        },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
    ]);

    const duplicates = findPotentialDuplicates(activeHackathonsForDup);

    return NextResponse.json({
      stats: {
        totalUsers,
        totalHackathons,
        archivedHackathons,
        pendingSubmissions,
        openReports,
        duplicatesCount: duplicates.length,
      },
      submissions,
      reports,
      sources,
      syncLogs,
      users,
      duplicates,
    });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("Admin overview error:", e);
    return NextResponse.json({ error: "Failed to load admin overview" }, { status: 500 });
  }
}

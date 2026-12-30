import { NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";
import crypto from "crypto";
import { AuthError, requireUser } from "@/lib/auth";
import { parseBrochure } from "@/lib/brochure-parser";
import { prisma } from "@/lib/prisma";
import { buildFingerprint } from "@/lib/dedup";
import { extractLocationParts } from "@/lib/geo";
import { mapHackathonToDTO } from "@/lib/hackathons";
import { scheduleDefaultRemindersForHackathon } from "@/lib/reminders";
import { sanitizeUrl, slugify } from "@/lib/utils";

const ALLOWED_BROCHURE_TYPES = new Map<string, string>([
  ["application/pdf", ".pdf"],
  ["image/png", ".png"],
  ["image/jpeg", ".jpg"],
  ["image/webp", ".webp"],
  ["image/gif", ".gif"],
]);

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB

function safeParseDate(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const formData = await req.formData();
    const file = formData.get("file");
    const preset = String(formData.get("preset") || "");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please attach a brochure file (PDF or image)." }, { status: 400 });
    }

    const ext = ALLOWED_BROCHURE_TYPES.get(file.type);
    if (!ext) {
      return NextResponse.json(
        { error: "Only PDF, PNG, JPG, WebP, or GIF brochures are supported." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "Brochure must be smaller than 8 MB." }, { status: 400 });
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const fileName = `brochure-${Date.now()}-${crypto.randomBytes(5).toString("hex")}${ext}`;
    const dir = path.join(process.cwd(), "public", "uploads", "brochures");
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, fileName), bytes);

    const brochureUrl = `/uploads/brochures/${fileName}`;
    const isImage = file.type.startsWith("image/");
    const { extracted, method } = await parseBrochure(bytes, file.type, file.name);

    const isKiit =
      preset === "kiit" ||
      /\bkiit\b/i.test(`${file.name} ${extracted.title} ${extracted.organiserName} ${extracted.description}`);

    const title = extracted.title?.trim() || (isKiit ? "KIIT Hackathon" : "Local Hackathon");
    const organiserName =
      extracted.organiserName?.trim() || (isKiit ? "KIIT University" : "Local / Campus Organiser");
    const city = extracted.city?.trim() || (isKiit ? "Bhubaneswar" : "");
    const state = extracted.state?.trim() || (isKiit ? "Odisha" : "");
    const description =
      extracted.description?.trim() || `Uploaded from brochure (${file.name}).`;

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const registrationUrl = sanitizeUrl(extracted.registrationUrl) || `${appUrl}${brochureUrl}`;

    const startDate = safeParseDate(extracted.startDate);
    const endDate = safeParseDate(extracted.endDate);
    const registrationDeadline = safeParseDate(extracted.registrationDeadline);
    const proposalDeadline = safeParseDate(extracted.proposalDeadline);

    const geo = extractLocationParts([city, state, "India"].filter(Boolean).join(", "));
    const themes = extracted.themes
      ? extracted.themes.split(",").map((s) => s.trim()).filter(Boolean)
      : ["Campus Hackathon"];

    let fingerprint = buildFingerprint({
      title,
      organiserName,
      startDate,
      registrationUrl,
    });
    const dup = await prisma.hackathon.findUnique({ where: { fingerprint } });
    if (dup) {
      fingerprint = `${fingerprint.slice(0, 24)}-${Date.now().toString(36)}`;
    }

    const baseSlug = slugify(title) || "brochure-hackathon";
    const uniqueSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 7)}`;

    const created = await prisma.hackathon.create({
      data: {
        slug: uniqueSlug,
        title,
        tagline: `Added automatically from brochure (${file.name})`,
        description,
        organiserName,
        sourcePlatform: "Brochure Upload",
        externalId: `brochure-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        fingerprint,
        location: extracted.mode === "ONLINE" ? "Online" : [city, state, "India"].filter(Boolean).join(", ") || "Local Campus",
        city: city || geo.city,
        state: state || geo.state,
        country: geo.country || "India",
        latitude: geo.lat,
        longitude: geo.lng,
        mode: extracted.mode || "OFFLINE",
        isFree: true,
        startDate,
        endDate,
        registrationDeadline,
        proposalDeadline,
        eventTiming: extracted.eventTiming || null,
        prizePoolText: extracted.prizePoolText || null,
        prizePoolUsd: 0,
        currency: "INR",
        themes: JSON.stringify(themes),
        requiredSkills: "[]",
        difficulty: "ALL",
        registrationUrl,
        websiteUrl: registrationUrl,
        detailsUrl: brochureUrl,
        bannerUrl: isImage ? brochureUrl : null,
        isCollegeEvent: extracted.isCollegeEvent ?? true,
        verified: false,
        verificationStatus: "UNVERIFIED",
        status: "UPCOMING",
        createdByUserId: user.id,
        isPublic: false,
      },
    });

    await prisma.savedHackathon.create({
      data: { userId: user.id, hackathonId: created.id },
    });

    await prisma.registration.create({
      data: {
        userId: user.id,
        hackathonId: created.id,
        trackingStatus: "REGISTERED",
        currentStage: proposalDeadline ? "Idea / Proposal" : "Registered",
        trackOnDashboard: true,
        registeredAt: new Date(),
        personalNotes: `Uploaded brochure: ${file.name}`,
      },
    });

    const remindersCreated = await scheduleDefaultRemindersForHackathon(user.id, created.id);

    return NextResponse.json(
      {
        ok: true,
        saved: true,
        brochureUrl,
        method,
        remindersCreated,
        hackathon: mapHackathonToDTO(created, { isSaved: true, trackingStatus: "REGISTERED" }),
      },
      { status: 201 }
    );
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("Brochure upload error:", e);
    return NextResponse.json({ error: "Failed to process brochure" }, { status: 500 });
  }
}

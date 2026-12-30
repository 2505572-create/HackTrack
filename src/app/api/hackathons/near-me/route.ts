import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveCityCoords, KNOWN_CITIES } from "@/lib/geo";
import { mapHackathonToDTO } from "@/lib/hackathons";
import { haversineKm } from "@/lib/utils";

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    const { searchParams } = new URL(req.url);
    const cityParam = searchParams.get("city") || user?.profile?.city || "Bengaluru";
    const resolved = resolveCityCoords(cityParam);
    const activeCity = resolved?.city || cityParam;
    const activeState = resolved?.state || null;

    const allActive = await prisma.hackathon.findMany({
      where: { isPublic: true, status: { in: ["UPCOMING", "ONGOING"] } },
      orderBy: [{ startDate: "asc" }, { createdAt: "desc" }],
      take: 250,
    });

    const savedSet = user
      ? new Set(
          (await prisma.savedHackathon.findMany({ where: { userId: user.id }, select: { hackathonId: true } })).map(
            (s) => s.hackathonId
          )
        )
      : new Set<string>();

    const mapped = allActive.map((h) => {
      const dist =
        resolved && h.latitude !== null && h.longitude !== null
          ? haversineKm(resolved.lat, resolved.lng, h.latitude, h.longitude)
          : null;
      return mapHackathonToDTO(h, { isSaved: savedSet.has(h.id), distanceKm: dist });
    });

    const cityLower = activeCity.toLowerCase();
    const stateLower = activeState?.toLowerCase() ?? null;

    const inCity = mapped.filter(
      (h) =>
        h.mode !== "ONLINE" &&
        ((h.city && h.city.toLowerCase().includes(cityLower)) ||
          (h.location && h.location.toLowerCase().includes(cityLower)) ||
          (typeof h.distanceKm === "number" && h.distanceKm <= 60))
    );

    const collegeInCity = inCity.filter((h) => h.isCollegeEvent);
    const communityInCity = inCity.filter((h) => !h.isCollegeEvent);

    const inCityIds = new Set(inCity.map((h) => h.id));
    const nearbyState = mapped.filter(
      (h) =>
        !inCityIds.has(h.id) &&
        h.mode !== "ONLINE" &&
        ((stateLower && h.state?.toLowerCase().includes(stateLower)) ||
          (typeof h.distanceKm === "number" && h.distanceKm <= 450))
    );

    const onlineAccessible = mapped.filter((h) => h.mode === "ONLINE").slice(0, 12);

    const mapMarkers = mapped
      .filter((h) => h.mode !== "ONLINE" && h.latitude !== null && h.longitude !== null)
      .slice(0, 120);

    return NextResponse.json({
      selectedCity: activeCity,
      selectedState: activeState,
      center: resolved ? { lat: resolved.lat, lng: resolved.lng } : { lat: 12.9716, lng: 77.5946 },
      availableCities: KNOWN_CITIES.slice(0, 30).map((c) => ({ city: c.city, state: c.state, country: c.country })),
      sections: {
        collegeInCity,
        communityInCity,
        nearbyState,
        allInCity: inCity,
        onlineAccessible,
      },
      mapMarkers,
    });
  } catch (e) {
    console.error("GET /api/hackathons/near-me error:", e);
    return NextResponse.json({ error: "Failed to load nearby hackathons" }, { status: 500 });
  }
}

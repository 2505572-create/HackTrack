"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { HackathonDTO } from "@/lib/hackathons";

interface NearMeMapProps {
  center: { lat: number; lng: number };
  markers: HackathonDTO[];
}

export function NearMeMap({ center, markers }: NearMeMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    if (!mapRef.current) {
      mapRef.current = L.map(containerRef.current, {
        center: [center.lat, center.lng],
        zoom: 6,
        scrollWheelZoom: true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 18,
      }).addTo(mapRef.current);
    } else {
      mapRef.current.setView([center.lat, center.lng], 7, { animate: true });
    }

    const map = mapRef.current;
    const layerGroup = L.layerGroup().addTo(map);

    // Center marker for selected city
    L.circleMarker([center.lat, center.lng], {
      radius: 9,
      fillColor: "#4f46e5",
      color: "#ffffff",
      weight: 3,
      fillOpacity: 0.95,
    })
      .bindPopup("<strong>Selected City</strong>")
      .addTo(layerGroup);

    for (const h of markers) {
      if (h.latitude === null || h.longitude === null) continue;
      // Slight deterministic jitter when multiple venues share city centroid
      const jitterLat = h.latitude + ((h.id.charCodeAt(h.id.length - 1) % 7) - 3) * 0.012;
      const jitterLng = h.longitude + ((h.id.charCodeAt(h.id.length - 2) % 7) - 3) * 0.012;

      L.circleMarker([jitterLat, jitterLng], {
        radius: 7,
        fillColor: h.isCollegeEvent ? "#10b981" : "#f59e0b",
        color: "#ffffff",
        weight: 2,
        fillOpacity: 0.9,
      })
        .bindPopup(
          `<div style="min-width:190px;font-family:Inter,sans-serif;">
            <div style="font-weight:700;font-size:13px;margin-bottom:2px;">${h.title.replace(/</g, "&lt;")}</div>
            <div style="font-size:11px;color:#475569;margin-bottom:6px;">${(h.city || h.location || "").replace(/</g, "&lt;")} · ${h.sourcePlatform}</div>
            <a href="/hackathons/${h.slug}" style="font-size:11px;color:#4f46e5;font-weight:600;text-decoration:none;">View details →</a>
          </div>`
        )
        .addTo(layerGroup);
    }

    return () => {
      layerGroup.remove();
    };
  }, [center.lat, center.lng, markers]);

  useEffect(() => {
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  return (
    <div className="rounded-2xl border border-[var(--border)] overflow-hidden bg-[var(--surface)] relative">
      <div ref={containerRef} className="w-full h-[380px] sm:h-[440px] z-10" />
      <div className="px-4 py-2.5 border-t border-[var(--border)] flex flex-wrap items-center gap-4 text-[11px] text-[var(--fg-muted)]">
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-indigo-600" /> Selected City</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> College Hackathon</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Community / Offline Event</span>
        <span className="ml-auto text-[var(--fg-subtle)]">{markers.length} mapped venues via OpenStreetMap</span>
      </div>
    </div>
  );
}

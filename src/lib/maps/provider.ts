import { haversineKm } from "@/lib/calculations/fees";

export interface LatLng { lat: number; lng: number }
export interface RouteResult { distanceKm: number; durationMin: number; source: "straight_line_estimate" | "google" | "mapbox" }

/**
 * Map/route provider interface (spec 3.1): swap Google Maps or Mapbox in without touching callers.
 * Until a provider key is configured the platform uses a straight-line estimate, and every order
 * records distance_source = 'straight_line_estimate' so it can be audited later.
 */
export interface MapProvider {
  name: string;
  route(from: LatLng, to: LatLng): Promise<RouteResult>;
  navigationUrl(to: LatLng, from?: LatLng): string;
}

export const straightLineProvider: MapProvider = {
  name: "straight-line",
  async route(from, to) {
    const distanceKm = haversineKm(from.lat, from.lng, to.lat, to.lng);
    return { distanceKm, durationMin: Math.ceil((distanceKm / 25) * 60), source: "straight_line_estimate" };
  },
  navigationUrl(to, from) {
    const origin = from ? `&origin=${from.lat},${from.lng}` : "";
    return `https://www.google.com/maps/dir/?api=1&destination=${to.lat},${to.lng}${origin}&travelmode=driving`;
  },
};

export function getMapProvider(): MapProvider {
  // Add Google/Mapbox implementations here when keys are available (Phase 7).
  return straightLineProvider;
}

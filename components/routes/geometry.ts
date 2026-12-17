/**
 * Shapes the route map draws, kept apart from `RouteMap` so that pages can
 * use them without loading MapLibre.
 */
import type { LngLat } from "./usePlaceCoordinates";

export type MapLine = {
  coordinates: LngLat[];
  /** No journey saved for this gap. */
  dashed: boolean;
};

export type MapMarker = {
  at: LngLat;
  /** Position of the place in the route, from 1. */
  number: number;
  title: string;
  /** Extra lines for the popup, e.g. the stays there. */
  details: string[];
};

/** One shown route, ready to draw. */
export type MapRoute = {
  key: string;
  color: string;
  lines: MapLine[];
  markers: MapMarker[];
};

/** Points along the great circle from `a` to `b`, for flight lines. */
export function greatCircle(a: LngLat, b: LngLat, steps = 32): LngLat[] {
  const rad = Math.PI / 180;
  const [lng1, lat1, lng2, lat2] = [a[0] * rad, a[1] * rad, b[0] * rad, b[1] * rad];
  const d =
    2 *
    Math.asin(
      Math.sqrt(
        Math.sin((lat2 - lat1) / 2) ** 2 +
          Math.cos(lat1) * Math.cos(lat2) * Math.sin((lng2 - lng1) / 2) ** 2,
      ),
    );
  if (d < 1e-6) return [a, b];
  const points: LngLat[] = [];
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const A = Math.sin((1 - f) * d) / Math.sin(d);
    const B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(lat1) * Math.cos(lng1) + B * Math.cos(lat2) * Math.cos(lng2);
    const y = A * Math.cos(lat1) * Math.sin(lng1) + B * Math.cos(lat2) * Math.sin(lng2);
    const z = A * Math.sin(lat1) + B * Math.sin(lat2);
    points.push([
      Math.atan2(y, x) / rad,
      Math.atan2(z, Math.sqrt(x * x + y * y)) / rad,
    ]);
  }
  // Keep longitudes continuous across the antimeridian.
  for (let i = 1; i < points.length; i++) {
    while (points[i][0] - points[i - 1][0] > 180) points[i][0] -= 360;
    while (points[i][0] - points[i - 1][0] < -180) points[i][0] += 360;
  }
  return points;
}


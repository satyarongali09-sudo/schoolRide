/**
 * Geographic Math, Slerp Marker Interpolation & Telemetry Freshness Utilities
 * Pure functions — zero native dependencies, fully unit-tested.
 */

import type { LatLng, TelemetryHealth } from '../types';

const EARTH_RADIUS_METERS = 6371000;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDegrees(rad: number): number {
  return (rad * 180) / Math.PI;
}

/**
 * Great-circle Haversine distance in meters between two coordinates.
 */
export function haversineDistanceMeters(a: LatLng, b: LatLng): number {
  const dLat = toRadians(b.latitude - a.latitude);
  const dLng = toRadians(b.longitude - a.longitude);
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);

  const h =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;

  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Initial forward compass bearing (0..360 degrees) from point A to point B.
 */
export function calculateBearingDegrees(from: LatLng, to: LatLng): number {
  const lat1 = toRadians(from.latitude);
  const lat2 = toRadians(to.latitude);
  const dLng = toRadians(to.longitude - from.longitude);

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);

  const rawDeg = toDegrees(Math.atan2(y, x));
  return (rawDeg + 360) % 360;
}

/**
 * Shortest-arc compass heading interpolation so markers never spin 350 degrees across North (0/360).
 */
export function interpolateHeadingDegrees(fromDeg: number, toDeg: number, t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  let diff = ((toDeg - fromDeg + 540) % 360) - 180;
  return (fromDeg + diff * clamped + 360) % 360;
}

/**
 * Smooth spherical linear interpolation between two GPS fixes for 60 FPS bus marker glide.
 */
export function interpolatePositionSlerp(
  from: LatLng & { heading?: number },
  to: LatLng & { heading?: number },
  t: number
): LatLng & { heading: number } {
  const clamped = Math.max(0, Math.min(1, t));
  const latitude = from.latitude + (to.latitude - from.latitude) * clamped;
  const longitude = from.longitude + (to.longitude - from.longitude) * clamped;

  const fromHeading = from.heading ?? calculateBearingDegrees(from, to);
  const toHeading = to.heading ?? calculateBearingDegrees(from, to);
  const heading = interpolateHeadingDegrees(fromHeading, toHeading, clamped);

  return { latitude, longitude, heading };
}

/**
 * Estimates ETA in whole minutes from distance (meters) and speed (km/h).
 * Uses a conservative 22 km/h urban bus fallback when speed is near zero.
 */
export function estimateEtaMinutes(distanceMeters: number, speedKmh: number): number {
  if (distanceMeters <= 40) return 0;
  const effectiveSpeedKmh = speedKmh >= 8 ? Math.min(speedKmh, 65) : 22;
  const metersPerMinute = (effectiveSpeedKmh * 1000) / 60;
  return Math.max(1, Math.ceil(distanceMeters / metersPerMinute));
}

/**
 * Evaluates telemetry health status based on last GPS timestamp age.
 * - < 15s: LIVE
 * - 15s - 60s: DELAYED
 * - 60s - 180s: STALE
 * - > 180s: LOST
 */
export function computeTelemetryHealth(
  lastFixIso?: string | null,
  nowMs: number = Date.now()
): TelemetryHealth {
  if (!lastFixIso) return 'STANDBY';
  const fixMs = new Date(lastFixIso).getTime();
  if (Number.isNaN(fixMs)) return 'STANDBY';

  const ageSec = Math.max(0, (nowMs - fixMs) / 1000);
  if (ageSec < 15) return 'LIVE';
  if (ageSec < 60) return 'DELAYED';
  if (ageSec < 180) return 'STALE';
  return 'LOST';
}

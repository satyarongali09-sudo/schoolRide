/**
 * Free Public APIs Integration Service
 * Implements the zero-cost, zero-API-key stack from `/free-public-apis`:
 * 1. OSRM (Open Source Routing Machine) — live driving polylines & ETA
 * 2. Nominatim (OpenStreetMap) — reverse geocoding & address lookup (1 req/s policy + spatial cache)
 * 3. Open-Meteo — live route weather conditions & rain/fog safety advisories
 */

import type { LatLng, OsrmRouteResult, RouteAirQualityInfo, RouteWeatherInfo } from '../types';
import { estimateEtaMinutes, haversineDistanceMeters } from '../utilities/geo';

const OSRM_BASE_URL = 'https://router.project-osrm.org/route/v1/driving';
const NOMINATIM_BASE_URL = 'https://nominatim.openstreetmap.org';
const OPEN_METEO_BASE_URL = 'https://api.open-meteo.com/v1/forecast';
const OPEN_METEO_AQI_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const QR_SERVER_BASE_URL = 'https://api.qrserver.com/v1/create-qr-code/';
const NOMINATIM_USER_AGENT = 'SchoolRideAndroid/1.0 (contact@schoolride.in)';

const routeCache = new Map<string, OsrmRouteResult>();
const geocodeCache = new Map<string, { address: string; timestamp: number }>();
const weatherCache = new Map<string, { data: RouteWeatherInfo; timestamp: number }>();
const aqiCache = new Map<string, { data: RouteAirQualityInfo; timestamp: number }>();

let lastNominatimRequestMs = 0;

/**
 * Pure parser for OSRM GeoJSON route responses.
 */
export function parseOsrmRouteResponse(json: any, fallbackWaypoints: LatLng[]): OsrmRouteResult {
  const route = json?.routes?.[0];
  const rawCoords: Array<[number, number]> | undefined = route?.geometry?.coordinates;

  if (!route || !Array.isArray(rawCoords) || rawCoords.length < 2) {
    return buildFallbackRoute(fallbackWaypoints);
  }

  const coordinates: LatLng[] = rawCoords.map(([lng, lat]) => ({
    latitude: Number(lat),
    longitude: Number(lng),
  }));

  const distanceKm = Number(((route.distance ?? 0) / 1000).toFixed(2));
  const durationMinutes = Math.max(1, Math.round((route.duration ?? 0) / 60));

  return {
    coordinates,
    distanceKm,
    durationMinutes,
    source: 'OSRM',
  };
}

/**
 * Pure fallback route builder when offline or OSRM unavailable.
 */
export function buildFallbackRoute(waypoints: LatLng[]): OsrmRouteResult {
  if (waypoints.length < 2) {
    return {
      coordinates: waypoints,
      distanceKm: 0,
      durationMinutes: 0,
      source: 'FALLBACK',
    };
  }

  let totalMeters = 0;
  for (let i = 1; i < waypoints.length; i++) {
    totalMeters += haversineDistanceMeters(waypoints[i - 1], waypoints[i]);
  }

  return {
    coordinates: waypoints,
    distanceKm: Number((totalMeters / 1000).toFixed(2)),
    durationMinutes: estimateEtaMinutes(totalMeters, 24),
    source: 'FALLBACK',
  };
}

/**
 * Pure parser for Nominatim reverse geocoding response.
 */
export function parseNominatimReverseResponse(json: any): string {
  if (!json) return 'Route Corridor';
  const addr = json.address || {};
  const road = addr.road || addr.pedestrian || addr.suburb || addr.neighbourhood;
  const area = addr.suburb || addr.city_district || addr.city || addr.town;

  if (road && area && road !== area) {
    return `${road}, ${area}`;
  }
  if (road) return road;
  if (json.display_name) {
    return String(json.display_name).split(',').slice(0, 2).join(',').trim();
  }
  return 'Route Corridor';
}

/**
 * Maps Open-Meteo WMO weather codes to human-readable status, Ionicons name, and safety advisory.
 */
export function mapWmoWeatherCode(code: number, precipitationMm = 0, windSpeedKmh = 0): {
  conditionLabel: string;
  iconName: string;
  hasWeatherAdvisory: boolean;
  advisoryMessage?: string;
} {
  if (code >= 95) {
    return {
      conditionLabel: 'Thunderstorm',
      iconName: 'thunderstorm',
      hasWeatherAdvisory: true,
      advisoryMessage: 'Thunderstorm alert along route. Expect minor transit delays.',
    };
  }
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || precipitationMm >= 0.5) {
    return {
      conditionLabel: precipitationMm >= 4 ? 'Heavy Rain' : 'Rain Showers',
      iconName: 'rainy',
      hasWeatherAdvisory: true,
      advisoryMessage: 'Wet road conditions along route — driver advised to reduce speed.',
    };
  }
  if (code === 45 || code === 48) {
    return {
      conditionLabel: 'Fog / Low Visibility',
      iconName: 'cloud',
      hasWeatherAdvisory: true,
      advisoryMessage: 'Low visibility fog along route. Drive with hazard fog lights.',
    };
  }
  if (windSpeedKmh >= 40) {
    return {
      conditionLabel: 'High Winds',
      iconName: 'flag',
      hasWeatherAdvisory: true,
      advisoryMessage: 'Strong crosswinds detected along corridor.',
    };
  }
  if (code >= 1 && code <= 3) {
    return {
      conditionLabel: code === 1 ? 'Mostly Clear' : 'Partly Cloudy',
      iconName: 'partly-sunny',
      hasWeatherAdvisory: false,
    };
  }
  return {
    conditionLabel: 'Clear Sky',
    iconName: 'sunny',
    hasWeatherAdvisory: false,
  };
}

/**
 * Classifies US AQI into parent-friendly child outdoor air safety tiers.
 */
export function classifyUsAqi(usAqi: number): {
  category: RouteAirQualityInfo['category'];
  label: string;
  isAdvisory: boolean;
  advisoryMessage?: string;
} {
  const safeAqi = Number.isFinite(usAqi) ? Math.max(0, Math.round(usAqi)) : 45;
  if (safeAqi <= 50) {
    return {
      category: 'GOOD',
      label: 'Good Air',
      isAdvisory: false,
    };
  }
  if (safeAqi <= 100) {
    return {
      category: 'MODERATE',
      label: 'Moderate Air',
      isAdvisory: false,
    };
  }
  if (safeAqi <= 150) {
    return {
      category: 'SENSITIVE',
      label: 'Sensitive Groups',
      isAdvisory: true,
      advisoryMessage: 'Elevated particulate level — sensitive children should wait indoors until bus nears stop.',
    };
  }
  return {
    category: 'UNHEALTHY',
    label: 'High AQI Alert',
    isAdvisory: true,
    advisoryMessage: 'Unhealthy air quality along route — keep bus cabin windows closed and use AC filtration.',
  };
}

/**
 * Builds a zero-auth, zero-cost QR code URL from goqr.me (api.qrserver.com) for Digital Pickup Passes.
 */
export function buildPickupPassQrUrl(payload: {
  studentName: string;
  admissionNumber?: string;
  recipientName: string;
  pin: string;
  authorizedDate: string;
}): string {
  const qrBody = JSON.stringify({
    app: 'SchoolRide',
    type: 'CUSTODY_PASS',
    student: payload.studentName,
    adm: payload.admissionNumber || 'N/A',
    collector: payload.recipientName,
    pin: payload.pin,
    date: payload.authorizedDate,
  });

  return (
    `${QR_SERVER_BASE_URL}?size=220x220&margin=8&color=1F2937&bgcolor=FFFFFF` +
    `&data=${encodeURIComponent(qrBody)}`
  );
}

class FreeApisService {
  /**
   * Fetches driving polyline geometry and travel duration from OSRM Public API.
   */
  public async fetchOsrmRoute(waypoints: LatLng[]): Promise<OsrmRouteResult> {
    if (waypoints.length < 2) {
      return buildFallbackRoute(waypoints);
    }

    const cacheKey = waypoints
      .map((w) => `${w.latitude.toFixed(4)},${w.longitude.toFixed(4)}`)
      .join(';');

    const cached = routeCache.get(cacheKey);
    if (cached) return cached;

    try {
      const coordString = waypoints
        .map((w) => `${w.longitude},${w.latitude}`)
        .join(';');
      const url = `${OSRM_BASE_URL}/${coordString}?overview=full&geometries=geojson`;

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);

      if (!response.ok) {
        return buildFallbackRoute(waypoints);
      }

      const json = await response.json();
      const parsed = parseOsrmRouteResponse(json, waypoints);
      routeCache.set(cacheKey, parsed);
      return parsed;
    } catch {
      return buildFallbackRoute(waypoints);
    }
  }

  /**
   * Reverse geocodes coordinates into a street/landmark label via OpenStreetMap Nominatim.
   * Respects the 1 request/second policy and caches rounded ~110m grid cells for 10 mins.
   */
  public async reverseGeocodeNominatim(latitude: number, longitude: number): Promise<string> {
    const cacheKey = `${latitude.toFixed(3)},${longitude.toFixed(3)}`;
    const cached = geocodeCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < 10 * 60 * 1000) {
      return cached.address;
    }

    const now = Date.now();
    if (now - lastNominatimRequestMs < 1100) {
      return cached?.address || 'Along Assigned Route';
    }
    lastNominatimRequestMs = now;

    try {
      const url = `${NOMINATIM_BASE_URL}/reverse?lat=${latitude}&lon=${longitude}&format=json`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const response = await fetch(url, {
        headers: { 'User-Agent': NOMINATIM_USER_AGENT },
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!response.ok) {
        return cached?.address || 'Along Assigned Route';
      }

      const json = await response.json();
      const address = parseNominatimReverseResponse(json);
      geocodeCache.set(cacheKey, { address, timestamp: Date.now() });
      return address;
    } catch {
      return cached?.address || 'Along Assigned Route';
    }
  }

  /**
   * Address search via Nominatim for stop/school lookups.
   */
  public async searchAddressNominatim(
    query: string
  ): Promise<Array<{ displayName: string; latitude: number; longitude: number }>> {
    const trimmed = query.trim();
    if (trimmed.length < 3) return [];

    const now = Date.now();
    if (now - lastNominatimRequestMs < 1100) {
      return [];
    }
    lastNominatimRequestMs = now;

    try {
      const url = `${NOMINATIM_BASE_URL}/search?q=${encodeURIComponent(trimmed)}&format=json&limit=5`;
      const response = await fetch(url, {
        headers: { 'User-Agent': NOMINATIM_USER_AGENT },
      });
      if (!response.ok) return [];
      const rows = await response.json();
      if (!Array.isArray(rows)) return [];
      return rows.map((r: any) => ({
        displayName: String(r.display_name || ''),
        latitude: Number(r.lat),
        longitude: Number(r.lon),
      }));
    } catch {
      return [];
    }
  }

  /**
   * Fetches live weather conditions from Open-Meteo (zero auth, CORS enabled).
   */
  public async fetchRouteWeather(latitude: number, longitude: number): Promise<RouteWeatherInfo | null> {
    const cacheKey = `${latitude.toFixed(2)},${longitude.toFixed(2)}`;
    const cached = weatherCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < 10 * 60 * 1000) {
      return cached.data;
    }

    try {
      const url =
        `${OPEN_METEO_BASE_URL}?latitude=${latitude}&longitude=${longitude}` +
        `&current=temperature_2m,precipitation,weather_code,wind_speed_10m`;

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);

      if (!response.ok) return null;
      const json = await response.json();
      const current = json?.current;
      if (!current) return null;

      const temperatureC = Number(current.temperature_2m ?? 28);
      const precipitationMm = Number(current.precipitation ?? 0);
      const windSpeedKmh = Number(current.wind_speed_10m ?? 8);
      const weatherCode = Number(current.weather_code ?? 0);

      const mapped = mapWmoWeatherCode(weatherCode, precipitationMm, windSpeedKmh);
      const info: RouteWeatherInfo = {
        temperatureC,
        windSpeedKmh,
        precipitationMm,
        weatherCode,
        conditionLabel: mapped.conditionLabel,
        iconName: mapped.iconName,
        hasWeatherAdvisory: mapped.hasWeatherAdvisory,
        advisoryMessage: mapped.advisoryMessage,
        fetchedAt: new Date().toISOString(),
      };

      weatherCache.set(cacheKey, { data: info, timestamp: Date.now() });
      return info;
    } catch {
      return cached?.data || null;
    }
  }

  /**
   * Fetches live US AQI & PM2.5/PM10 from Open-Meteo Air Quality API (zero auth, CORS enabled).
   */
  public async fetchRouteAirQuality(
    latitude: number,
    longitude: number
  ): Promise<RouteAirQualityInfo | null> {
    const cacheKey = `${latitude.toFixed(2)},${longitude.toFixed(2)}`;
    const cached = aqiCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < 15 * 60 * 1000) {
      return cached.data;
    }

    try {
      const url =
        `${OPEN_METEO_AQI_URL}?latitude=${latitude}&longitude=${longitude}` +
        `&current=us_aqi,pm2_5,pm10`;

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);

      if (!response.ok) return cached?.data || null;
      const json = await response.json();
      const current = json?.current;
      if (!current) return cached?.data || null;

      const usAqi = Math.max(0, Math.round(Number(current.us_aqi ?? 42)));
      const pm25 = Number(Number(current.pm2_5 ?? 10).toFixed(1));
      const pm10 = Number(Number(current.pm10 ?? 22).toFixed(1));
      const classified = classifyUsAqi(usAqi);

      const info: RouteAirQualityInfo = {
        usAqi,
        pm25,
        pm10,
        category: classified.category,
        label: classified.label,
        isAdvisory: classified.isAdvisory,
        advisoryMessage: classified.advisoryMessage,
        fetchedAt: new Date().toISOString(),
      };

      aqiCache.set(cacheKey, { data: info, timestamp: Date.now() });
      return info;
    } catch {
      return cached?.data || null;
    }
  }
}

export const freeApisService = new FreeApisService();
